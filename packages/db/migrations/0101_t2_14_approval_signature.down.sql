-- Retour de 0101. Une approbation signée ne se dé-signe pas : refus si la
-- table porte des lignes.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM azimut.approval) THEN
    RAISE EXCEPTION 'azimut.approval porte des décisions signées ; retour refusé (A2.2, point 7).';
  END IF;
END;
$$;

DROP TRIGGER sign_approval ON azimut.approval;
DROP FUNCTION azimut.sign_approval();
ALTER TABLE azimut.approval DROP CONSTRAINT approval_comment_length;
ALTER TABLE azimut.approval DROP CONSTRAINT approval_signature_hash_format;
ALTER TABLE azimut.approval DROP COLUMN signature_hash;
ALTER TABLE azimut.approval RENAME COLUMN user_id TO reviewer_id;
DROP TRIGGER stamp_user_id ON azimut.approval;
CREATE TRIGGER stamp_reviewer_id BEFORE INSERT ON azimut.approval
  FOR EACH ROW EXECUTE FUNCTION azimut.stamp_current_user('reviewer_id');
CREATE OR REPLACE FUNCTION azimut.audit_approval() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM azimut.write_audit(NEW.org_id, 'proof.' || NEW.decision, 'proof', NEW.proof_id, NULL,
    jsonb_build_object('approval_id', NEW.id, 'decision', NEW.decision, 'reviewer_id', NEW.reviewer_id));
  RETURN NULL;
END;
$$;
