-- Retour de 0098. Une épreuve émise au modèle de A5.6 ne se recompose pas en
-- épreuve par face : le retour s'arrête s'il en existe (A2.2, point 7).

DO $$
DECLARE
  existing bigint;
BEGIN
  SELECT count(*) INTO existing FROM azimut.proof;
  IF existing > 0 THEN
    RAISE EXCEPTION
      'azimut.proof porte % épreuve(s) émise(s) par version ; le retour au modèle par face les perdrait (A2.2, point 7).',
      existing;
  END IF;
END;
$$;

ALTER TABLE azimut.job DROP CONSTRAINT job_kind_check;
ALTER TABLE azimut.job ADD CONSTRAINT job_kind_check CHECK (kind = ANY (ARRAY[
  'import_plan', 'import_roster', 'compile_artworks', 'build_delivery_archive',
  'build_wall_plans', 'build_kiosk_package', 'export_quantities', 'audit_site'
]));

DROP TRIGGER after_approval_insert ON azimut.approval;
DROP FUNCTION azimut.apply_approval_to_version();
DROP POLICY support_version_review_select ON azimut.support_version;
DROP POLICY support_version_review_update ON azimut.support_version;
REVOKE SELECT (id, org_id, support_id, version, state), UPDATE (state) ON azimut.support_version FROM azimut_proof_review;
DROP POLICY approval_review_select ON azimut.approval;
REVOKE SELECT (org_id, proof_id, decision) ON azimut.approval FROM azimut_proof_review;
REVOKE SELECT (support_version_id) ON azimut.proof FROM azimut_proof_review;
ALTER TABLE azimut.approval DROP CONSTRAINT approval_rejection_has_reason;

DROP TRIGGER guard_support_version_transition ON azimut.support_version;
DROP FUNCTION azimut.guard_support_version_transition();

DROP TRIGGER guard_proof_writer ON azimut.proof;
DROP FUNCTION azimut.guard_proof_writer();

DROP POLICY role_read ON azimut.proof;
DROP POLICY role_insert ON azimut.proof;

DROP INDEX azimut.idx_proof_support_version;
ALTER TABLE azimut.proof
  DROP COLUMN support_version_id,
  DROP COLUMN issued_at,
  ADD COLUMN face_id uuid NOT NULL,
  ADD COLUMN version integer NOT NULL,
  ADD COLUMN status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','approved','rejected','superseded')),
  ADD COLUMN submitted_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN reviewed_at timestamptz,
  ADD COLUMN reviewer_id uuid;
ALTER TABLE azimut.support_version DROP CONSTRAINT support_version_org_id_id_key;
-- La clé composite de 0076.
ALTER TABLE azimut.proof ADD CONSTRAINT proof_face_id_fkey
  FOREIGN KEY (org_id, face_id) REFERENCES azimut.support_face(org_id, id) ON DELETE CASCADE;
COMMENT ON CONSTRAINT proof_face_id_fkey ON azimut.proof IS 'A6.1 (0076) : clé composite par organisation';

-- Les politiques par rôle de 0077.
CREATE POLICY role_read ON azimut.proof AS RESTRICTIVE FOR SELECT TO authenticated
  USING (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin','designer','owner_rep','operator','auditor']))
    OR (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['vendor']))
        AND face_id IN (SELECT f.id FROM azimut.support_face f)));
CREATE POLICY role_insert ON azimut.proof AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin','designer','operator']))
    OR (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['vendor']))
        AND face_id IN (SELECT f.id FROM azimut.support_face f)
        AND status = 'pending' AND reviewer_id IS NULL AND reviewed_at IS NULL));

-- Le déclencheur de validation de 0076, sous son rôle propriétaire.
GRANT SELECT (id, org_id, status), UPDATE (status, reviewed_at, reviewer_id) ON azimut.proof TO azimut_proof_review;
CREATE FUNCTION azimut.apply_approval_to_proof()
RETURNS trigger
SECURITY DEFINER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  UPDATE azimut.proof
    SET status = NEW.decision,
        reviewed_at = NEW.decided_at,
        reviewer_id = NEW.reviewer_id
    WHERE id = NEW.proof_id
      AND org_id = NEW.org_id
      AND status = 'pending';
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION azimut.apply_approval_to_proof() FROM PUBLIC;
GRANT CREATE ON SCHEMA azimut TO azimut_proof_review;
ALTER FUNCTION azimut.apply_approval_to_proof() OWNER TO azimut_proof_review;
REVOKE CREATE ON SCHEMA azimut FROM azimut_proof_review;

CREATE TRIGGER after_approval_insert
  AFTER INSERT ON azimut.approval
  FOR EACH ROW EXECUTE FUNCTION azimut.apply_approval_to_proof();
