-- Retour de 0103. Une police déclarée depuis serait perdue, avec l'auteur de
-- sa déclaration : le retour s'arrête s'il en existe (A2.2, point 7).
DO $$
DECLARE
  existing bigint;
BEGIN
  SELECT count(*) INTO existing FROM azimut.font_asset;
  IF existing > 0 THEN
    RAISE EXCEPTION 'azimut.font_asset porte % police(s) ; le retour les perdrait (A2.2, point 7).', existing;
  END IF;
END;
$$;

DROP TABLE azimut.font_asset;
DROP FUNCTION azimut.guard_font_asset();
DELETE FROM azimut.command_table WHERE table_name IN ('font_asset');
