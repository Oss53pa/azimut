-- T-2.14 — l'épreuve alignée sur A5.6, et les transitions de version de D9.1.
-- Décisions d'Oss53pa du 15 décembre 2026 : aligner `proof` sur le cahier, et
-- émettre l'épreuve par un travail du compilateur (`issue_proof`).
--
-- 1. `proof` suivait un autre modèle que le cahier : une épreuve par face,
--    avec son propre état. A5.6 : `proof (id, org_id, support_version_id,
--    storage_path, issued_at)`, l'état étant porté par la version (D9.1).
-- 2. D9.1 : « Les transitions non listées sont interdites et lèvent une
--    erreur. » Rien ne les gardait. Elles le sont désormais :
--      draft → in_review      émission d'une épreuve, par le seul service ;
--      in_review → approved   une approbation l'écrit ;
--      in_review → draft      un rejet l'écrit, motif obligatoire ;
--      approved → superseded  une version plus récente du support est approuvée.
--    Une version naît `draft`.
-- 3. M04.G8 : le contrôle bloquant qui précède l'émission est celui du
--    compilateur, qui seul porte le paquet de règles. Le travail `issue_proof`
--    entre dans la liste des travaux ; une épreuve ne s'écrit que par lui.
--
-- A2.2, point 7 : aucune ligne n'est transformée. Une base qui porterait déjà
-- des épreuves arrête la migration, au lieu de les recomposer.

DO $$
DECLARE
  existing bigint;
BEGIN
  SELECT count(*) INTO existing FROM azimut.proof;
  IF existing > 0 THEN
    RAISE EXCEPTION
      'azimut.proof porte % épreuve(s) du modèle par face. Leur reprise vers le modèle par version (A5.6) est une décision à prendre avant cette migration (A2.2, point 7).',
      existing;
  END IF;
END;
$$;

-- ── 1. proof, modèle de A5.6 ────────────────────────────────────────────────

DROP TRIGGER after_approval_insert ON azimut.approval;
DROP FUNCTION azimut.apply_approval_to_proof();

-- Les politiques par rôle de 0077 lisent `face_id` : elles tombent avec la
-- colonne et se reposent sur la version, plus bas.
DROP POLICY role_read ON azimut.proof;
DROP POLICY role_insert ON azimut.proof;

ALTER TABLE azimut.proof
  DROP COLUMN face_id,
  DROP COLUMN version,
  DROP COLUMN status,
  DROP COLUMN submitted_at,
  DROP COLUMN reviewed_at,
  DROP COLUMN reviewer_id,
  ADD COLUMN support_version_id uuid NOT NULL REFERENCES azimut.support_version(id) ON DELETE RESTRICT,
  ADD COLUMN issued_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX idx_proof_support_version ON azimut.proof(support_version_id);

-- A6.2 (0077) : le fabricant lit l'épreuve d'une version qu'il voit, celle
-- d'un support de son lot. Il n'en dépose plus : l'épreuve est émise par le
-- service seul (décision du 15 décembre 2026, ci-dessous).
CREATE POLICY role_read ON azimut.proof AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin','designer','owner_rep','operator','auditor']))
    OR (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['vendor']))
        AND support_version_id IN (SELECT v.id FROM azimut.support_version v)));
CREATE POLICY role_insert ON azimut.proof AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin','designer','operator'])));

-- Une épreuve appartient à l'organisation de sa version, et ne s'écrit que par
-- le service ; une fois émise, elle ne change plus (D9.1 : l'émission fige le
-- contenu). Sa suppression reste soumise au cloisonnement : `proof` n'est pas
-- une table d'A12.3, la purge d'O15 doit pouvoir la vider, et la clé de
-- `approval` refuse déjà le retrait d'une épreuve décidée.
CREATE FUNCTION azimut.guard_proof_writer()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'une épreuve émise ne se modifie pas' USING ERRCODE = '42501';
  END IF;
  IF NOT azimut.session_is_compiler() THEN
    RAISE EXCEPTION 'une épreuve ne s''émet que par le service de compilation' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM azimut.support_version v WHERE v.id = NEW.support_version_id AND v.org_id = NEW.org_id
  ) THEN
    RAISE EXCEPTION 'épreuve rattachée hors de son organisation' USING ERRCODE = '23514';
  END IF;
  -- D9.1 : l'émission fait passer un brouillon en revue ; elle ne s'ajoute
  -- pas à une version déjà en revue, approuvée ou remplacée.
  IF NOT EXISTS (
    SELECT 1 FROM azimut.support_version v WHERE v.id = NEW.support_version_id AND v.state = 'draft'
  ) THEN
    RAISE EXCEPTION 'une épreuve ne s''émet que sur une version en brouillon' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER guard_proof_writer
  BEFORE INSERT OR UPDATE ON azimut.proof
  FOR EACH ROW EXECUTE FUNCTION azimut.guard_proof_writer();

-- ── 2. Transitions de version, D9.1 ─────────────────────────────────────────

CREATE FUNCTION azimut.guard_support_version_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  proofs_total integer;
  proofs_undecided integer;
  proofs_approved integer;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.state <> 'draft' THEN
      RAISE EXCEPTION 'une version naît en brouillon (draft), pas en %', NEW.state USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.state = OLD.state THEN
    RETURN NEW;
  END IF;

  -- Les épreuves de la version, et leurs décisions. Une épreuve ne s'émet que
  -- sur un brouillon, et un rejet seul rend au brouillon : une version en
  -- revue porte donc une seule épreuve sans décision, la dernière émise. Le
  -- compte en tient lieu, sans dépendre de l'heure d'émission.
  SELECT count(*),
         count(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM azimut.approval a WHERE a.proof_id = p.id)),
         count(*) FILTER (WHERE EXISTS (SELECT 1 FROM azimut.approval a WHERE a.proof_id = p.id AND a.decision = 'approved'))
    INTO proofs_total, proofs_undecided, proofs_approved
    FROM azimut.proof p WHERE p.support_version_id = NEW.id;

  IF OLD.state = 'draft' AND NEW.state = 'in_review' THEN
    IF azimut.session_is_compiler() AND proofs_undecided = 1 THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'une épreuve ne s''émet que par le service, après contrôle (M04.G8)' USING ERRCODE = '42501';
  ELSIF OLD.state = 'in_review' AND NEW.state IN ('approved', 'draft') THEN
    IF proofs_total > 0 AND proofs_undecided = 0
       AND (proofs_approved > 0) = (NEW.state = 'approved') THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'une version en revue ne change d''état que par une décision écrite' USING ERRCODE = '42501';
  ELSIF OLD.state = 'approved' AND NEW.state = 'superseded' THEN
    IF EXISTS (
      SELECT 1 FROM azimut.support_version o
      WHERE o.support_id = NEW.support_id AND o.id <> NEW.id AND o.state = 'approved' AND o.version > NEW.version
    ) THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'une version approuvée n''est remplacée que par une version plus récente approuvée' USING ERRCODE = '42501';
  END IF;
  RAISE EXCEPTION 'transition interdite : % vers % (D9.1)', OLD.state, NEW.state USING ERRCODE = '23514';
END;
$$;

CREATE TRIGGER guard_support_version_transition
  BEFORE INSERT OR UPDATE OF state ON azimut.support_version
  FOR EACH ROW EXECUTE FUNCTION azimut.guard_support_version_transition();

-- D9.1 : la décision écrite fait la transition. L'approbation approuve la
-- version et remplace la précédente ; le rejet la rend au brouillon, et son
-- motif est obligatoire.
--
-- La fonction n'est pas SECURITY DEFINER, contrairement à celle qu'elle
-- remplace : sous FORCE ROW LEVEL SECURITY, son propriétaire ne verrait aucune
-- version (voir 0071), et la décision passerait sans effet. Elle s'exécute
-- sous l'identité de l'approbateur, par les politiques ordinaires.
ALTER TABLE azimut.approval
  ADD CONSTRAINT approval_rejection_has_reason CHECK (decision <> 'rejected' OR btrim(comment) <> '');

-- Celui qui décide, `owner_rep` (0085), n'écrit pas les versions (0075). Comme
-- la mise à jour de l'épreuve en 0076, le déclencheur appartient donc à
-- `azimut_proof_review`, rôle sans connexion : il ne voit des versions et des
-- épreuves que celles des organisations de l'utilisateur courant, et ne touche
-- que l'état des versions de l'organisation de la décision.
CREATE FUNCTION azimut.apply_approval_to_version()
RETURNS trigger
SECURITY DEFINER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  target_id uuid;
  target_support uuid;
  target_state text;
BEGIN
  SELECT v.id, v.support_id, v.state INTO target_id, target_support, target_state
    FROM azimut.support_version v
    JOIN azimut.proof p ON p.support_version_id = v.id
    WHERE p.id = NEW.proof_id AND p.org_id = NEW.org_id AND v.org_id = NEW.org_id;
  IF target_id IS NULL OR target_state <> 'in_review' THEN
    RAISE EXCEPTION 'une décision ne porte que sur une version en revue' USING ERRCODE = '23514';
  END IF;
  IF NEW.decision = 'approved' THEN
    UPDATE azimut.support_version SET state = 'approved'
      WHERE id = target_id AND org_id = NEW.org_id;
    UPDATE azimut.support_version SET state = 'superseded'
      WHERE support_id = target_support AND org_id = NEW.org_id
        AND id <> target_id AND state = 'approved';
  ELSE
    UPDATE azimut.support_version SET state = 'draft'
      WHERE id = target_id AND org_id = NEW.org_id;
  END IF;
  RETURN NEW;
END;
$$;

-- La garde des transitions s'exécute alors sous ce rôle : elle lit les
-- épreuves de la version et leurs décisions.
GRANT SELECT (support_version_id) ON azimut.proof TO azimut_proof_review;
GRANT SELECT (id, org_id, support_id, version, state), UPDATE (state) ON azimut.support_version TO azimut_proof_review;
GRANT SELECT (org_id, proof_id, decision) ON azimut.approval TO azimut_proof_review;
CREATE POLICY approval_review_select ON azimut.approval
  FOR SELECT TO azimut_proof_review
  USING (org_id IN (SELECT azimut.user_org_ids()));
CREATE POLICY support_version_review_select ON azimut.support_version
  FOR SELECT TO azimut_proof_review
  USING (org_id IN (SELECT azimut.user_org_ids()));
CREATE POLICY support_version_review_update ON azimut.support_version
  FOR UPDATE TO azimut_proof_review
  USING (org_id IN (SELECT azimut.user_org_ids()))
  WITH CHECK (org_id IN (SELECT azimut.user_org_ids()));

REVOKE ALL ON FUNCTION azimut.apply_approval_to_version() FROM PUBLIC;
GRANT CREATE ON SCHEMA azimut TO azimut_proof_review;
ALTER FUNCTION azimut.apply_approval_to_version() OWNER TO azimut_proof_review;
REVOKE CREATE ON SCHEMA azimut FROM azimut_proof_review;

CREATE TRIGGER after_approval_insert
  AFTER INSERT ON azimut.approval
  FOR EACH ROW EXECUTE FUNCTION azimut.apply_approval_to_version();

-- ── 3. Le travail d'émission ────────────────────────────────────────────────

ALTER TABLE azimut.job DROP CONSTRAINT job_kind_check;
ALTER TABLE azimut.job ADD CONSTRAINT job_kind_check CHECK (kind = ANY (ARRAY[
  'import_plan', 'import_roster', 'compile_artworks', 'build_delivery_archive',
  'build_wall_plans', 'build_kiosk_package', 'export_quantities', 'audit_site', 'issue_proof'
]));

-- ── A6.1 et A6.3 : ce que la chaîne de sécurité pose sur toute table ─────────
--
-- Les clés vers une table portant `org_id` sont composites (0076) : une
-- ligne d'une organisation ne désigne pas celle d'une autre, et le refus
-- ne dit pas si la ligne visée existe.

ALTER TABLE azimut.support_version ADD CONSTRAINT support_version_org_id_id_key UNIQUE (org_id, id);
COMMENT ON CONSTRAINT support_version_org_id_id_key ON azimut.support_version IS 'A6.1 : cible des clés composites par organisation';
ALTER TABLE azimut.proof DROP CONSTRAINT proof_support_version_id_fkey,
  ADD CONSTRAINT proof_support_version_id_fkey FOREIGN KEY (org_id, support_version_id)
    REFERENCES azimut.support_version(org_id, id) ON DELETE RESTRICT;
COMMENT ON CONSTRAINT proof_support_version_id_fkey ON azimut.proof IS 'A6.1 : clé composite par organisation';
