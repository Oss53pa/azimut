-- Retour aux six natures d'empreinte d'avant 0090.
--
-- Ce sens-là resserre la contrainte. Redescendre sur une base portant des
-- cloisons ferait échouer l'ajout de la contrainte au milieu de la migration :
-- l'arrêt est donc explicite et se produit avant toute modification (A2.2,
-- point 7). Une cloison n'a pas d'équivalent parmi les six natures restantes ;
-- son sort est une décision métier, à prendre avant la descente.

DO $$
DECLARE
  restantes bigint;
BEGIN
  SELECT count(*) INTO restantes
  FROM azimut.footprint
  WHERE kind = 'partition';

  IF restantes > 0 THEN
    RAISE EXCEPTION
      'azimut.footprint porte % cloison(s). Cette migration inverse les rejetterait. Trancher leur sort avant de redescendre (A2.2, point 7).',
      restantes;
  END IF;
END;
$$;

ALTER TABLE azimut.footprint
  DROP CONSTRAINT IF EXISTS footprint_kind_check;

ALTER TABLE azimut.footprint
  ADD CONSTRAINT footprint_kind_check
  CHECK (kind IN ('cell', 'circulation', 'technical', 'vertical_core', 'outdoor',
                  'parking_space'));
