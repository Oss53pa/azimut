-- Retour de 0102. Une composition enregistrée depuis serait perdue : le
-- retour s'arrête s'il en existe (A2.2, point 7).
DO $$
DECLARE
  existing bigint;
BEGIN
  SELECT count(*) INTO existing FROM azimut.layout_composition;
  IF existing > 0 THEN
    RAISE EXCEPTION 'azimut.layout_composition porte % composition(s) ; le retour les perdrait (A2.2, point 7).', existing;
  END IF;
END;
$$;

DROP TABLE azimut.layout_composition;
DROP FUNCTION azimut.guard_layout_composition();
DROP FUNCTION azimut.layout_elements_problem(jsonb);
DELETE FROM azimut.command_table WHERE table_name IN ('layout_composition');
