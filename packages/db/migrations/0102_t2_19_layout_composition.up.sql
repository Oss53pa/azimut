-- T-2.19 — la composition de page (E9.3, E9.4). Décision d'Oss53pa du
-- 16 décembre 2026 (A2.2) sur ce qu'E9.3 laisse ouvert : la liste des formats
-- et la forme de `elements`.
--
--   layout_composition (id, org_id, site_id, level_id, target,
--                       page_format, elements jsonb, updated_at)
--                      target in ('print','kiosk','web')
--
-- E9.4 : la légende et la rose des vents sont générées depuis les données ;
-- « seule leur position est composée ». `elements` ne porte donc que des
-- positions et des marges, jamais de contenu : une clé de plus est refusée.
--
--   page_format : A0 à A4, en portrait ou en paysage, ou l'écran de borne.
--   elements    : { title_block, legend, compass : { x_mm, y_mm, anchor },
--                   margins_mm : { top, right, bottom, left } }
--
-- Une composition par niveau et par cible. Possédée par le module 01, comme
-- l'habillage (partie H). Additive : une table neuve (A2.2, point 7).

-- ── Conformité de `elements` ──────────────────────────────────────────────
--
-- Rend le premier écart trouvé, ou NULL. Champs inconnus refusés à chaque
-- niveau, nombres bornés.

CREATE FUNCTION azimut.layout_elements_problem(p jsonb)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  name text;
  item jsonb;
  side text;
BEGIN
  IF jsonb_typeof(p) IS DISTINCT FROM 'object' THEN RETURN 'elements n''est pas un objet'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_object_keys(p) k
             WHERE k NOT IN ('title_block', 'legend', 'compass', 'margins_mm')) THEN
    RETURN 'champ inconnu dans elements';
  END IF;
  FOREACH name IN ARRAY ARRAY['title_block', 'legend', 'compass'] LOOP
    item := p->name;
    IF jsonb_typeof(item) IS DISTINCT FROM 'object'
       OR EXISTS (SELECT 1 FROM jsonb_object_keys(item) k WHERE k NOT IN ('x_mm', 'y_mm', 'anchor'))
       OR jsonb_typeof(item->'x_mm') IS DISTINCT FROM 'number'
       OR jsonb_typeof(item->'y_mm') IS DISTINCT FROM 'number'
       OR (item->>'x_mm')::numeric NOT BETWEEN 0 AND 2000
       OR (item->>'y_mm')::numeric NOT BETWEEN 0 AND 2000
       OR jsonb_typeof(item->'anchor') IS DISTINCT FROM 'string'
       OR item->>'anchor' NOT IN ('top_left', 'top_center', 'top_right',
                                  'middle_left', 'center', 'middle_right',
                                  'bottom_left', 'bottom_center', 'bottom_right') THEN
      RETURN format('%s : position non conforme', name);
    END IF;
  END LOOP;
  item := p->'margins_mm';
  IF jsonb_typeof(item) IS DISTINCT FROM 'object'
     OR EXISTS (SELECT 1 FROM jsonb_object_keys(item) k WHERE k NOT IN ('top', 'right', 'bottom', 'left')) THEN
    RETURN 'margins_mm non conforme';
  END IF;
  FOREACH side IN ARRAY ARRAY['top', 'right', 'bottom', 'left'] LOOP
    IF jsonb_typeof(item->side) IS DISTINCT FROM 'number'
       OR (item->>side)::numeric NOT BETWEEN 0 AND 500 THEN
      RETURN format('margins_mm.%s non conforme', side);
    END IF;
  END LOOP;
  RETURN NULL;
END;
$$;

-- ── La table ──────────────────────────────────────────────────────────────

CREATE TABLE azimut.layout_composition (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES azimut.organization(id) ON DELETE RESTRICT,
  site_id      uuid NOT NULL REFERENCES azimut.site(id) ON DELETE RESTRICT,
  level_id     uuid NOT NULL REFERENCES azimut.level(id) ON DELETE CASCADE,
  target       text NOT NULL CHECK (target IN ('print', 'kiosk', 'web')),
  page_format  text NOT NULL CHECK (page_format IN (
                 'A0_portrait', 'A0_landscape', 'A1_portrait', 'A1_landscape',
                 'A2_portrait', 'A2_landscape', 'A3_portrait', 'A3_landscape',
                 'A4_portrait', 'A4_landscape', 'kiosk_screen')),
  elements     jsonb NOT NULL CHECK (pg_column_size(elements) <= 4096),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  -- L'impression se fait sur papier, la borne sur son écran ; le web prend l'un ou l'autre.
  CONSTRAINT layout_composition_format_target CHECK (
    (target = 'print' AND page_format <> 'kiosk_screen')
    OR (target = 'kiosk' AND page_format = 'kiosk_screen')
    OR target = 'web'),
  UNIQUE (org_id, level_id, target)
);
CREATE INDEX idx_layout_composition_org ON azimut.layout_composition(org_id);
CREATE INDEX idx_layout_composition_site ON azimut.layout_composition(site_id);

CREATE FUNCTION azimut.guard_layout_composition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  problem text;
BEGIN
  problem := azimut.layout_elements_problem(NEW.elements);
  IF problem IS NOT NULL THEN
    RAISE EXCEPTION 'composition non conforme à E9.3 : %', problem USING ERRCODE = '23514';
  END IF;
  IF NOT EXISTS (
    SELECT 1
      FROM azimut.level l
      JOIN azimut.building b ON b.id = l.building_id
     WHERE l.id = NEW.level_id AND b.site_id = NEW.site_id
       AND l.org_id = NEW.org_id AND b.org_id = NEW.org_id
  ) THEN
    RAISE EXCEPTION 'composition rattachée hors de son site' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER guard_layout_composition
  BEFORE INSERT OR UPDATE OF org_id, site_id, level_id, elements ON azimut.layout_composition
  FOR EACH ROW EXECUTE FUNCTION azimut.guard_layout_composition();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON azimut.layout_composition
  FOR EACH ROW EXECUTE FUNCTION azimut.set_updated_at();
CREATE TRIGGER guard_object_lock BEFORE UPDATE OR DELETE ON azimut.layout_composition
  FOR EACH ROW EXECUTE FUNCTION azimut.guard_object_lock();

-- ── Cloisonnement (A6.1, A6.2, 0075, 0080), comme l'habillage ─────────────

ALTER TABLE azimut.layout_composition ENABLE ROW LEVEL SECURITY;
ALTER TABLE azimut.layout_composition FORCE ROW LEVEL SECURITY;
CREATE POLICY layout_composition_org_policy ON azimut.layout_composition FOR ALL TO authenticated
  USING (org_id IN (SELECT azimut.user_org_ids()))
  WITH CHECK (org_id IN (SELECT azimut.user_org_ids()));
-- A6.2 (0075) : les politiques par rôle. Le second facteur est tenu par
-- `user_org_ids()` (0080).
CREATE POLICY role_read ON azimut.layout_composition AS RESTRICTIVE FOR SELECT TO authenticated
  USING (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin','designer','owner_rep','operator','auditor'])));
CREATE POLICY role_insert ON azimut.layout_composition AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin','designer','operator'])));
CREATE POLICY role_update ON azimut.layout_composition AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin','designer','operator'])))
  WITH CHECK (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin','designer','operator'])));
CREATE POLICY role_delete ON azimut.layout_composition AS RESTRICTIVE FOR DELETE TO authenticated
  USING (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin','designer','operator'])));
GRANT SELECT, INSERT, UPDATE, DELETE ON azimut.layout_composition TO authenticated;

-- ── A6.1 et A6.3 : ce que la chaîne de sécurité pose sur toute table ─────────

ALTER TABLE azimut.layout_composition DROP CONSTRAINT layout_composition_site_id_fkey,
  ADD CONSTRAINT layout_composition_site_id_fkey FOREIGN KEY (org_id, site_id)
    REFERENCES azimut.site(org_id, id) ON DELETE RESTRICT;
COMMENT ON CONSTRAINT layout_composition_site_id_fkey ON azimut.layout_composition IS 'A6.1 : clé composite par organisation';
ALTER TABLE azimut.layout_composition DROP CONSTRAINT layout_composition_level_id_fkey,
  ADD CONSTRAINT layout_composition_level_id_fkey FOREIGN KEY (org_id, level_id)
    REFERENCES azimut.level(org_id, id) ON DELETE CASCADE;
COMMENT ON CONSTRAINT layout_composition_level_id_fkey ON azimut.layout_composition IS 'A6.1 : clé composite par organisation';

CREATE TRIGGER guard_input BEFORE INSERT OR UPDATE ON azimut.layout_composition
  FOR EACH ROW EXECUTE FUNCTION azimut.guard_input();
CREATE TRIGGER rate_write AFTER INSERT OR UPDATE OR DELETE ON azimut.layout_composition
  FOR EACH STATEMENT EXECUTE FUNCTION azimut.rate_write();

-- E5.1 et D-4 (0078) : la liste blanche des commandes suit le registre de
-- propriété (`OWNED_TABLES`).
INSERT INTO azimut.command_table (table_name, modules, can_create, can_update, can_delete) VALUES
  ('layout_composition', ARRAY['01-socle'], true, true, true);
