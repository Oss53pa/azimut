-- T-2.14 — `approval` alignée sur A5.6 : (id, org_id, proof_id, user_id,
-- decision, comment, decided_at, signature_hash).
--
-- 1. `reviewer_id` devient `user_id`, toujours posé par la base à
--    l'insertion (0076).
-- 2. `signature_hash` — le cahier n'en donne pas le contenu. Décision
--    d'Oss53pa du 15 décembre 2026 : l'empreinte du contenu signé, c'est-à-
--    dire l'empreinte figée de la version en revue (`content_hash`, D9.1),
--    recopiée par la base à l'insertion. Personne ne la saisit ; aucun second
--    calcul d'empreinte n'est introduit (D7.2).
--
-- A2.2, point 7 : aucune ligne n'est transformée. Une approbation exige une
-- épreuve (clé RESTRICT), et 0098 n'a pu passer que sur une table `proof`
-- vide ; une base qui porterait néanmoins des approbations arrête la
-- migration plutôt que de leur inventer une signature.

DO $$
DECLARE
  existing bigint;
BEGIN
  SELECT count(*) INTO existing FROM azimut.approval;
  IF existing > 0 THEN
    RAISE EXCEPTION
      'azimut.approval porte % ligne(s) sans empreinte de signature. Leur reprise est une décision à prendre avant cette migration (A2.2, point 7).',
      existing;
  END IF;
END;
$$;

ALTER TABLE azimut.approval RENAME COLUMN reviewer_id TO user_id;

-- La signature est posée par la base (0076) : le déclencheur suit la colonne
-- renommée. Laissé sur l'ancien nom, il ne poserait plus rien, sans erreur.
DROP TRIGGER stamp_reviewer_id ON azimut.approval;
CREATE TRIGGER stamp_user_id BEFORE INSERT ON azimut.approval
  FOR EACH ROW EXECUTE FUNCTION azimut.stamp_current_user('user_id');

-- Le journal de la décision (0083) lit la colonne renommée, et garde
-- l'empreinte signée.
CREATE OR REPLACE FUNCTION azimut.audit_approval() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM azimut.write_audit(NEW.org_id, 'proof.' || NEW.decision, 'proof', NEW.proof_id, NULL,
    jsonb_build_object('approval_id', NEW.id, 'decision', NEW.decision, 'user_id', NEW.user_id,
                       'signature_hash', NEW.signature_hash));
  RETURN NULL;
END;
$$;

ALTER TABLE azimut.approval
  ADD COLUMN signature_hash text NOT NULL,
  ADD CONSTRAINT approval_signature_hash_format CHECK (signature_hash ~ '^sha256:[0-9a-f]{64}$');

-- Le motif est saisi par l'utilisateur : sa longueur est bornée en base.
ALTER TABLE azimut.approval
  ADD CONSTRAINT approval_comment_length CHECK (char_length(comment) <= 2000);

-- Sous l'identité du signataire (FORCE ROW LEVEL SECURITY, 0071) : il lit
-- l'épreuve et la version de son organisation. Une valeur proposée par
-- l'écrivain est remplacée.
--
-- Une épreuve que l'écrivain ne voit pas est refusée comme une épreuve
-- absente (23503, message fixe) : le refus est le même pour un identifiant
-- inexistant et pour une épreuve d'une autre organisation (A6.1, 0076), et il
-- précède la contrainte NOT NULL, dont le détail recopierait la ligne.
CREATE FUNCTION azimut.sign_approval()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  found_state text;
  signed text;
BEGIN
  NEW.signature_hash := NULL;
  SELECT v.state, v.content_hash INTO found_state, signed
    FROM azimut.proof p
    JOIN azimut.support_version v ON v.id = p.support_version_id
   WHERE p.id = NEW.proof_id;
  IF NOT FOUND THEN
    -- Sans utilisateur courant, le refus est celui de l'identité
    -- (`EDIT.WRITE_REFUSED`, 0076), pas celui de la cible.
    IF azimut.current_user_id() IS NULL THEN
      RAISE EXCEPTION 'EDIT.WRITE_REFUSED' USING ERRCODE = '42501';
    END IF;
    RAISE EXCEPTION 'épreuve absente' USING ERRCODE = '23503';
  END IF;
  IF found_state <> 'in_review' OR signed IS NULL THEN
    RAISE EXCEPTION 'une décision ne porte que sur une version en revue, dont l''empreinte est figée'
      USING ERRCODE = '23514';
  END IF;
  NEW.signature_hash := signed;
  RETURN NEW;
END;
$$;

CREATE TRIGGER sign_approval
  BEFORE INSERT ON azimut.approval
  FOR EACH ROW EXECUTE FUNCTION azimut.sign_approval();
