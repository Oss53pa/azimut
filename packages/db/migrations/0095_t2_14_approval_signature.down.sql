-- Retour de 0095. Une approbation signée ne se dé-signe pas : refus si la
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
ALTER TABLE azimut.approval ALTER COLUMN user_id DROP DEFAULT;
ALTER TABLE azimut.approval RENAME COLUMN user_id TO reviewer_id;
