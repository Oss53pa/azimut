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

CREATE FUNCTION azimut.apply_approval_to_version()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  target azimut.support_version%ROWTYPE;
BEGIN
  SELECT v.* INTO target FROM azimut.support_version v
    JOIN azimut.proof p ON p.support_version_id = v.id
    WHERE p.id = NEW.proof_id;
  IF target.id IS NULL OR target.state <> 'in_review' THEN
    RAISE EXCEPTION 'une décision ne porte que sur une version en revue' USING ERRCODE = '23514';
  END IF;
  IF NEW.decision = 'approved' THEN
    UPDATE azimut.support_version SET state = 'approved' WHERE id = target.id;
    UPDATE azimut.support_version SET state = 'superseded'
      WHERE support_id = target.support_id AND id <> target.id AND state = 'approved';
  ELSE
    UPDATE azimut.support_version SET state = 'draft' WHERE id = target.id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER after_approval_insert
  AFTER INSERT ON azimut.approval
  FOR EACH ROW EXECUTE FUNCTION azimut.apply_approval_to_version();

-- ── 3. Le travail d'émission ────────────────────────────────────────────────

ALTER TABLE azimut.job DROP CONSTRAINT job_kind_check;
ALTER TABLE azimut.job ADD CONSTRAINT job_kind_check CHECK (kind = ANY (ARRAY[
  'import_plan', 'import_roster', 'compile_artworks', 'build_delivery_archive',
  'build_wall_plans', 'build_kiosk_package', 'export_quantities', 'audit_site', 'issue_proof'
]));
