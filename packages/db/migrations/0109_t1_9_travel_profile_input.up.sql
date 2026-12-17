-- T-1.9 : la saisie d'un profil de parcours, tenue en base.
--
-- Le studio écrit désormais des profils (écran Profils, module 03). Jusqu'ici
-- la base ne contrôlait d'un profil que la forme de ses `jsonb` (0090) et,
-- comme pour toute table, les caractères et le plafond de texte (0082). Ce
-- lot ajoute ce que le modèle permet d'affirmer sans rien inventer :
--
-- 1. `key` et `name` sont des champs d'une ligne : non vides, sans espace de
--    bord, sans fin de ligne ni tabulation. Le cahier ne fixe aucune longueur
--    pour ces deux champs ; aucune n'est posée ici, le plafond générique
--    `input.text.max_chars` s'applique (0082).
-- 2. `excluded_edge_kinds` est un tableau de natures de nœud, sans doublon.
--    Le moteur compare chaque valeur à la nature des deux extrémités d'une
--    arête (`edge-traversal.ts`) : une valeur hors de l'énuméré de
--    `node.kind` (A5.3) n'exclurait rien, en silence.
--
-- `weights` n'est pas touché : sa forme n'est fixée ni par le cahier ni par le
-- code (`docs/decoupage-validation-jsonb.md`).
--
-- Additive : contraintes NOT VALID, comme 0088 et 0090. Les lignes existantes
-- ne sont pas rejugées ; toute écriture nouvelle l'est (A2.2, point 7).

CREATE FUNCTION azimut.node_kinds_valid(p jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE
SET search_path = ''
AS $$
  SELECT jsonb_typeof(p) = 'array'
     AND NOT EXISTS (
       SELECT 1 FROM jsonb_array_elements(p) e
       WHERE jsonb_typeof(e) <> 'string'
          OR (e #>> '{}') NOT IN (
            'entrance','junction','landing','elevator','stair',
            'escalator','emergency_exit','restroom','security_post',
            'information_point','destination_access'))
     AND (SELECT count(*) FROM jsonb_array_elements(p))
       = (SELECT count(DISTINCT e) FROM jsonb_array_elements(p) e)
$$;

ALTER TABLE azimut.travel_profile ADD CONSTRAINT travel_profile_key_input CHECK (
  char_length(key) >= 1 AND btrim(key) = key AND key !~ '[\t\n\r]') NOT VALID;
ALTER TABLE azimut.travel_profile ADD CONSTRAINT travel_profile_name_input CHECK (
  char_length(name) >= 1 AND btrim(name) = name AND name !~ '[\t\n\r]') NOT VALID;
ALTER TABLE azimut.travel_profile ADD CONSTRAINT travel_profile_excluded_edge_kinds_values
  CHECK (azimut.node_kinds_valid(excluded_edge_kinds)) NOT VALID;
