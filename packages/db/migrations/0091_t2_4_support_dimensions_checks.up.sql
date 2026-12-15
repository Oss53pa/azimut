-- T-2.4 — les cotes d'un support, validées en base.
--
-- E11 ouvre à l'écran de la face la « dérogation de format » : l'opérateur
-- saisit la largeur et la hauteur du support, et `dimensions_source` passe à
-- `overridden` (M04.G3). La base ne bornait rien : une cote nulle ou négative,
-- ou une dérogation sans cote, s'écrivait. La validation de l'écran ne compte
-- pas comme protection ; la base la porte.
--
-- Aucune borne haute : rien dans le cahier n'en fixe, et en inventer une serait
-- une valeur sans source.
--
-- A2.2, point 7 : aucune ligne n'est transformée. Une ligne existante qui ne
-- respecterait pas ces contraintes fait échouer la migration, en la nommant.

ALTER TABLE azimut.support
  ADD CONSTRAINT support_width_mm_positive CHECK (width_mm IS NULL OR width_mm > 0),
  ADD CONSTRAINT support_height_mm_positive CHECK (height_mm IS NULL OR height_mm > 0),
  ADD CONSTRAINT support_overridden_has_dimensions
    CHECK (dimensions_source IS DISTINCT FROM 'overridden' OR (width_mm IS NOT NULL AND height_mm IS NOT NULL));
