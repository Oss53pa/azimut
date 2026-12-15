-- Retour de 0100 : aucune ligne n'est touchée, seules les gardes tombent.
DROP TRIGGER guard_support_version_number ON azimut.support_version;
DROP FUNCTION azimut.guard_support_version_number();
DROP TRIGGER number_support_version ON azimut.support_version;
DROP FUNCTION azimut.number_support_version();
ALTER TABLE azimut.support_version ALTER COLUMN version DROP DEFAULT;
ALTER TABLE azimut.support_version DROP CONSTRAINT support_version_number_unique;
