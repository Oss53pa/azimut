-- Retour de 0099. Un gabarit enregistré depuis serait perdu : le retour
-- s'arrête s'il en existe (A2.2, point 7).
DO $$
DECLARE
  existing bigint;
BEGIN
  SELECT count(*) INTO existing FROM azimut.face_template;
  IF existing > 0 THEN
    RAISE EXCEPTION 'azimut.face_template porte % gabarit(s) ; le retour les perdrait (A2.2, point 7).', existing;
  END IF;
END;
$$;

DROP TABLE azimut.face_template;
DROP FUNCTION azimut.guard_face_template_definition();
DROP FUNCTION azimut.face_template_problem(text, jsonb);
DELETE FROM azimut.command_table WHERE table_name IN ('face_template');
