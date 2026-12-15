-- Retire les contraintes de cotes de 0097. Aucune ligne n'est touchée.
ALTER TABLE azimut.support
  DROP CONSTRAINT support_overridden_has_dimensions,
  DROP CONSTRAINT support_height_mm_positive,
  DROP CONSTRAINT support_width_mm_positive;
