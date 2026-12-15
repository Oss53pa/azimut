-- T-2.2 — le stockage des gabarits de face. Décision d'Oss53pa du
-- 16 décembre 2026 (A2.2, point 2).
--
-- A5.6 nomme un gabarit par sa clé (`support_typology.template_key`,
-- `support_face.template_key`) sans qu'aucune table ne le contienne : un site
-- lu en base n'avait aucun gabarit, et ni le studio ni le service ne pouvaient
-- composer une face, donc émettre une épreuve. D8.1 : « un gabarit est une
-- donnée, pas un composant » ; A6.2 en confie l'édition à l'organisation.
--
-- Une ligne par gabarit, unique par clé dans son organisation, possédée par le
-- module 04 comme les typologies qui la nomment. La définition est celle de
-- D8.2, et la base la refuse si elle n'y est pas conforme (D8.3) : la
-- validation du poste ne protège rien.
--
-- Additive : une table neuve, aucune ligne existante touchée (A2.2, point 7).

-- ── Conformité à D8.2 et D8.3 ─────────────────────────────────────────────
--
-- Rend le premier écart trouvé, ou NULL. Les champs inconnus sont refusés à
-- chaque niveau, les tailles sont bornées : une définition est une donnée
-- saisie, elle est traitée comme telle.

CREATE FUNCTION azimut.face_template_problem(p_key text, p_def jsonb)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  grid jsonb;
  sizing jsonb;
  block jsonb;
  area jsonb;
  binding jsonb;
  style jsonb;
  columns integer;
  role text;
  seen integer[] := '{}';
  idx integer;
BEGIN
  IF jsonb_typeof(p_def) <> 'object' THEN RETURN 'la définition n''est pas un objet'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_object_keys(p_def) k
             WHERE k NOT IN ('key', 'faceCount', 'grid', 'blocks', 'sizing')) THEN
    RETURN 'champ inconnu dans la définition';
  END IF;
  IF p_def->>'key' IS DISTINCT FROM p_key OR jsonb_typeof(p_def->'key') <> 'string' THEN
    RETURN 'la clé de la définition diffère de celle du gabarit';
  END IF;
  IF jsonb_typeof(p_def->'faceCount') <> 'number'
     OR (p_def->>'faceCount')::numeric <> trunc((p_def->>'faceCount')::numeric)
     OR (p_def->>'faceCount')::numeric NOT BETWEEN 1 AND 8 THEN
    RETURN 'faceCount doit être un entier de 1 à 8';
  END IF;

  grid := p_def->'grid';
  IF jsonb_typeof(grid) IS DISTINCT FROM 'object'
     OR EXISTS (SELECT 1 FROM jsonb_object_keys(grid) k WHERE k NOT IN ('columns', 'margin_mm', 'gutter_mm'))
     OR jsonb_typeof(grid->'columns') IS DISTINCT FROM 'number'
     OR jsonb_typeof(grid->'margin_mm') IS DISTINCT FROM 'number'
     OR jsonb_typeof(grid->'gutter_mm') IS DISTINCT FROM 'number' THEN
    RETURN 'grille non conforme';
  END IF;
  IF (grid->>'columns')::numeric <> trunc((grid->>'columns')::numeric)
     OR (grid->>'columns')::numeric NOT BETWEEN 1 AND 48
     OR (grid->>'margin_mm')::numeric < 0 OR (grid->>'gutter_mm')::numeric < 0 THEN
    RETURN 'grille non conforme';
  END IF;
  columns := (grid->>'columns')::integer;

  IF p_def ? 'sizing' THEN
    sizing := p_def->'sizing';
    IF jsonb_typeof(sizing) <> 'object'
       OR EXISTS (SELECT 1 FROM jsonb_object_keys(sizing) k WHERE k NOT IN ('mode', 'growAxis'))
       OR (sizing ? 'mode' AND sizing->>'mode' NOT IN ('computed', 'fixed'))
       OR (sizing ? 'growAxis' AND sizing->>'growAxis' NOT IN ('width', 'height')) THEN
      RETURN 'dimensionnement non conforme';
    END IF;
  END IF;

  IF jsonb_typeof(p_def->'blocks') IS DISTINCT FROM 'array' OR jsonb_array_length(p_def->'blocks') > 64 THEN
    RETURN 'blocs absents ou trop nombreux (64 au plus)';
  END IF;
  FOR block IN SELECT value FROM jsonb_array_elements(p_def->'blocks') LOOP
    IF jsonb_typeof(block) <> 'object'
       OR EXISTS (SELECT 1 FROM jsonb_object_keys(block) k WHERE k NOT IN ('index', 'kind', 'binding', 'area', 'style'))
       OR jsonb_typeof(block->'index') IS DISTINCT FROM 'number'
       OR (block->>'index')::numeric <> trunc((block->>'index')::numeric)
       OR (block->>'index')::numeric NOT BETWEEN 0 AND 63 THEN
      RETURN 'bloc non conforme';
    END IF;
    idx := (block->>'index')::integer;
    IF idx = ANY (seen) THEN RETURN format('indice de bloc en double (%s)', idx); END IF;
    seen := seen || idx;
    IF block->>'kind' IS NULL OR block->>'kind' NOT IN ('resolved', 'free', 'pictogram', 'map', 'legend') THEN
      RETURN format('bloc %s : nature inconnue', idx);
    END IF;

    area := block->'area';
    IF jsonb_typeof(area) IS DISTINCT FROM 'object'
       OR EXISTS (SELECT 1 FROM jsonb_object_keys(area) k WHERE k NOT IN ('col', 'colSpan', 'row'))
       OR jsonb_typeof(area->'col') IS DISTINCT FROM 'number'
       OR jsonb_typeof(area->'colSpan') IS DISTINCT FROM 'number'
       OR jsonb_typeof(area->'row') IS DISTINCT FROM 'number'
       OR (area->>'col')::numeric <> trunc((area->>'col')::numeric)
       OR (area->>'colSpan')::numeric <> trunc((area->>'colSpan')::numeric)
       OR (area->>'row')::numeric <> trunc((area->>'row')::numeric)
       OR (area->>'col')::numeric < 1 OR (area->>'colSpan')::numeric < 1
       OR (area->>'row')::numeric NOT BETWEEN 1 AND 64 THEN
      RETURN format('bloc %s : zone non conforme', idx);
    END IF;
    -- D8.3 : un bloc qui déborde de la grille est refusé.
    IF (area->>'col')::numeric + (area->>'colSpan')::numeric - 1 > columns THEN
      RETURN format('bloc %s : déborde de la grille', idx);
    END IF;

    binding := block->'binding';
    IF binding IS NULL OR jsonb_typeof(binding) = 'null' THEN
      -- D8.3 : seul un bloc `free` est saisi ; tout autre est résolu.
      IF block->>'kind' <> 'free' THEN RETURN format('bloc %s : liaison requise', idx); END IF;
    ELSIF jsonb_typeof(binding) <> 'object'
       OR EXISTS (SELECT 1 FROM jsonb_object_keys(binding) k WHERE k NOT IN ('source', 'field', 'limit'))
       OR jsonb_typeof(binding->'source') IS DISTINCT FROM 'string'
       OR jsonb_typeof(binding->'field') IS DISTINCT FROM 'string'
       OR length(binding->>'source') NOT BETWEEN 1 AND 64
       OR length(binding->>'field') NOT BETWEEN 1 AND 64
       OR (binding ? 'limit' AND (jsonb_typeof(binding->'limit') <> 'number'
           OR (binding->>'limit')::numeric <> trunc((binding->>'limit')::numeric)
           OR (binding->>'limit')::numeric NOT BETWEEN 1 AND 64)) THEN
      RETURN format('bloc %s : liaison non conforme', idx);
    END IF;

    IF block ? 'style' THEN
      style := block->'style';
      IF jsonb_typeof(style) <> 'object'
         OR EXISTS (SELECT 1 FROM jsonb_object_keys(style) k WHERE k NOT IN ('role', 'align'))
         OR jsonb_typeof(style->'role') IS DISTINCT FROM 'string'
         OR length(style->>'role') NOT BETWEEN 1 AND 64
         OR (style ? 'align' AND style->>'align' NOT IN ('left', 'center', 'right')) THEN
        RETURN format('bloc %s : style non conforme', idx);
      END IF;
      -- D8.3 : un rôle de la charte, jamais une couleur directe.
      role := lower(btrim(style->>'role'));
      IF role LIKE '#%' OR role ~ '^(rgb|rgba|hsl|hsla)\(' OR role LIKE 'var(--%' THEN
        RETURN format('bloc %s : couleur directe au lieu d''un rôle de la charte', idx);
      END IF;
    END IF;
  END LOOP;
  RETURN NULL;
END;
$$;

-- ── La table ──────────────────────────────────────────────────────────────

CREATE TABLE azimut.face_template (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES azimut.organization(id) ON DELETE RESTRICT,
  key         text NOT NULL CHECK (key ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
  definition  jsonb NOT NULL CHECK (pg_column_size(definition) <= 65536),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, key)
);
CREATE INDEX idx_face_template_org ON azimut.face_template(org_id);

CREATE FUNCTION azimut.guard_face_template_definition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  problem text;
BEGIN
  problem := azimut.face_template_problem(NEW.key, NEW.definition);
  IF problem IS NOT NULL THEN
    RAISE EXCEPTION 'gabarit non conforme à D8 (%) : %', NEW.key, problem USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER guard_face_template_definition
  BEFORE INSERT OR UPDATE OF key, definition ON azimut.face_template
  FOR EACH ROW EXECUTE FUNCTION azimut.guard_face_template_definition();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON azimut.face_template
  FOR EACH ROW EXECUTE FUNCTION azimut.set_updated_at();
CREATE TRIGGER guard_object_lock BEFORE UPDATE OR DELETE ON azimut.face_template
  FOR EACH ROW EXECUTE FUNCTION azimut.guard_object_lock();

-- ── Cloisonnement (A6.1, A6.2, 0075, 0080), comme `support_typology` ──

ALTER TABLE azimut.face_template ENABLE ROW LEVEL SECURITY;
ALTER TABLE azimut.face_template FORCE ROW LEVEL SECURITY;
CREATE POLICY face_template_org_policy ON azimut.face_template FOR ALL TO authenticated
  USING (org_id IN (SELECT azimut.user_org_ids()))
  WITH CHECK (org_id IN (SELECT azimut.user_org_ids()));
-- A6.2 (0075) : les politiques par rôle, comme sur toute table portant
-- `org_id`. Le second facteur est tenu par `user_org_ids()` (0080).
CREATE POLICY role_read ON azimut.face_template AS RESTRICTIVE FOR SELECT TO authenticated
  USING (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin','designer','owner_rep','operator','auditor'])));
CREATE POLICY role_insert ON azimut.face_template AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin','designer','operator'])));
CREATE POLICY role_update ON azimut.face_template AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin','designer','operator'])))
  WITH CHECK (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin','designer','operator'])));
CREATE POLICY role_delete ON azimut.face_template AS RESTRICTIVE FOR DELETE TO authenticated
  USING (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin','designer','operator'])));
GRANT SELECT, INSERT, UPDATE, DELETE ON azimut.face_template TO authenticated;

-- ── A6.1 et A6.3 : ce que la chaîne de sécurité pose sur toute table ─────────
--
-- La garde des entrées (0082) et le débit d'écriture (0084) : une table
-- créée après eux les reçoit dans sa propre migration.

CREATE TRIGGER guard_input BEFORE INSERT OR UPDATE ON azimut.face_template
  FOR EACH ROW EXECUTE FUNCTION azimut.guard_input();
CREATE TRIGGER rate_write AFTER INSERT OR UPDATE OR DELETE ON azimut.face_template
  FOR EACH STATEMENT EXECUTE FUNCTION azimut.rate_write();

-- E5.1 et D-4 (0078) : la liste blanche des commandes suit le registre de
-- propriété (`OWNED_TABLES`).
INSERT INTO azimut.command_table (table_name, modules, can_create, can_update, can_delete) VALUES
  ('face_template', ARRAY['04-signaletique'], true, true, true);
