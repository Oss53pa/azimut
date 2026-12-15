-- Retour de 0092. Une épreuve émise au modèle de A5.6 ne se recompose pas en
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
ALTER TABLE azimut.approval DROP CONSTRAINT approval_rejection_has_reason;

DROP TRIGGER guard_support_version_transition ON azimut.support_version;
DROP FUNCTION azimut.guard_support_version_transition();

DROP TRIGGER guard_proof_writer ON azimut.proof;
DROP FUNCTION azimut.guard_proof_writer();

DROP INDEX azimut.idx_proof_support_version;
ALTER TABLE azimut.proof
  DROP COLUMN support_version_id,
  DROP COLUMN issued_at,
  ADD COLUMN face_id uuid NOT NULL REFERENCES azimut.support_face(id) ON DELETE CASCADE,
  ADD COLUMN version integer NOT NULL,
  ADD COLUMN status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','approved','rejected','superseded')),
  ADD COLUMN submitted_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN reviewed_at timestamptz,
  ADD COLUMN reviewer_id uuid;

CREATE FUNCTION azimut.apply_approval_to_proof()
RETURNS trigger
SECURITY DEFINER
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE azimut.proof
    SET status = NEW.decision,
        reviewed_at = NEW.decided_at,
        reviewer_id = NEW.reviewer_id
    WHERE id = NEW.proof_id
      AND status = 'pending';
  RETURN NEW;
END;
$$;

CREATE TRIGGER after_approval_insert
  AFTER INSERT ON azimut.approval
  FOR EACH ROW EXECUTE FUNCTION azimut.apply_approval_to_proof();
