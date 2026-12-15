-- T-1.2c — la nature d'empreinte « cloison ». Décision d'Oss53pa du
-- 15 décembre 2026 (A2.2, point 2).
--
-- E7.2 : « Décalage parallèle : générer une cloison d'épaisseur donnée à
-- partir d'un axe. » A5.2 ne connaissait aucune cloison : une empreinte était
-- une cellule, une circulation, un local technique, un noyau vertical, de
-- l'extérieur ou une place. La cloison devient une septième nature : elle peut
-- porter un volume, et la vue isométrique comme les plans la tirent du même
-- modèle (S-1). Comme toute nature autre que `cell`, elle ne porte pas de code
-- d'unité (M01.S3).
--
-- Additive : la contrainte s'élargit, aucune ligne existante n'est lue ni
-- transformée (A2.2, point 7).

ALTER TABLE azimut.footprint
  DROP CONSTRAINT IF EXISTS footprint_kind_check;

ALTER TABLE azimut.footprint
  ADD CONSTRAINT footprint_kind_check
  CHECK (kind IN ('cell', 'circulation', 'technical', 'vertical_core', 'outdoor',
                  'parking_space', 'partition'));
