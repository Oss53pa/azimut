-- Retour de 0104. Un lien posé depuis serait perdu : le retour s'arrête s'il
-- en existe (A2.2, point 7).
DO $$
DECLARE
  existing bigint;
BEGIN
  SELECT count(*) INTO existing FROM azimut.charter_typeface WHERE font_asset_id IS NOT NULL;
  IF existing > 0 THEN
    RAISE EXCEPTION 'azimut.charter_typeface porte % lien(s) vers font_asset ; le retour les perdrait (A2.2, point 7).', existing;
  END IF;
END;
$$;

DROP INDEX azimut.idx_charter_typeface_font_asset;
ALTER TABLE azimut.charter_typeface DROP CONSTRAINT charter_typeface_font_asset_id_fkey;
ALTER TABLE azimut.charter_typeface DROP COLUMN font_asset_id;
ALTER TABLE azimut.font_asset DROP CONSTRAINT font_asset_org_id_id_key;
