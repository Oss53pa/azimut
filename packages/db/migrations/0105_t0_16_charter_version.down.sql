-- Retour de 0105. Les versions 1 sont posées par la montée et se retirent
-- avec elle ; une version suivante est un historique que le retour perdrait :
-- il s'arrête s'il en existe (A2.2, point 7).
DO $$
DECLARE
  existing bigint;
BEGIN
  SELECT count(*) INTO existing FROM azimut.charter_version WHERE version > 1;
  IF existing > 0 THEN
    RAISE EXCEPTION 'azimut.charter_version porte % version(s) suivante(s) ; le retour les perdrait (A2.2, point 7).', existing;
  END IF;
END;
$$;

DROP TRIGGER font_metrics_changed ON azimut.font_asset;
DROP TRIGGER charter_first_version ON azimut.charter;
DROP FUNCTION azimut.charter_current_version(uuid);
DROP FUNCTION azimut.font_metrics_changed();
DROP FUNCTION azimut.charter_first_version();
DROP FUNCTION azimut.bump_charter_versions(uuid, uuid[]);
DROP POLICY charter_version_writer_read ON azimut.charter_typeface;
REVOKE SELECT (org_id, charter_id, font_asset_id) ON azimut.charter_typeface FROM azimut_charter_version;
DROP TABLE azimut.charter_version;
REVOKE USAGE ON SCHEMA azimut FROM azimut_charter_version;
