-- T-0.16 — le registre des polices (G5.2).
--
--   font_asset (id, org_id, family, style, weight, storage_path,
--               metrics_path, metrics_hash, embeddable boolean,
--               licence_kind, licence_ref, declared_by, declared_at,
--               latin_coverage_ok boolean)
--              licence_kind in ('open','purchased','client_supplied','unknown')
--
-- Deux sortes de colonnes, et deux auteurs :
--
-- - la déclaration (famille, style, graisse, incorporabilité, licence) est
--   saisie par l'organisation. G5.3 : « le produit enregistre une déclaration
--   et son auteur, il ne l'atteste pas ». L'auteur et la date ne sont donc
--   jamais fournis par le poste : la base les pose depuis la session, à
--   chaque changement de la déclaration ;
-- - le fichier, sa table de métriques, l'empreinte de celle-ci et la
--   couverture latine sont produits par le service à l'import (G5.1, G5.2 :
--   « vérifiée automatiquement à l'import »). Une autre session ne les écrit
--   pas : une empreinte saisie à la main ne prouverait rien.
--
-- Possédée par le module 04 (partie Q). Additive : une table neuve (A2.2,
-- point 7).

CREATE TABLE azimut.font_asset (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id             uuid NOT NULL REFERENCES azimut.organization(id) ON DELETE RESTRICT,
  family             text NOT NULL CHECK (length(btrim(family)) BETWEEN 1 AND 128),
  style              text NOT NULL CHECK (length(btrim(style)) BETWEEN 1 AND 32),
  weight             integer NOT NULL CHECK (weight BETWEEN 1 AND 1000),
  storage_path       text CHECK (length(storage_path) BETWEEN 1 AND 512),
  metrics_path       text CHECK (length(metrics_path) BETWEEN 1 AND 512),
  metrics_hash       text CHECK (metrics_hash ~ '^sha256:[0-9a-f]{64}$'),
  embeddable         boolean NOT NULL DEFAULT false,
  licence_kind       text NOT NULL DEFAULT 'unknown'
                       CHECK (licence_kind IN ('open', 'purchased', 'client_supplied', 'unknown')),
  licence_ref        text CHECK (length(btrim(licence_ref)) BETWEEN 1 AND 256),
  declared_by        uuid,
  declared_at        timestamptz,
  latin_coverage_ok  boolean NOT NULL DEFAULT false,
  -- G5.1 : la table et son empreinte vont ensemble ; l'une sans l'autre ne
  -- se vérifie pas (FONT.METRICS_MISSING).
  CONSTRAINT font_asset_metrics_pair CHECK ((metrics_path IS NULL) = (metrics_hash IS NULL)),
  UNIQUE (org_id, family, style, weight)
);
CREATE INDEX idx_font_asset_org ON azimut.font_asset(org_id);

CREATE FUNCTION azimut.guard_font_asset()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT azimut.session_is_compiler() THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.storage_path IS NOT NULL OR NEW.metrics_path IS NOT NULL
         OR NEW.metrics_hash IS NOT NULL OR NEW.latin_coverage_ok THEN
        RAISE EXCEPTION 'font_asset : fichier, métriques et couverture sont posés par le service'
          USING ERRCODE = '42501';
      END IF;
    ELSIF NEW.storage_path IS DISTINCT FROM OLD.storage_path
       OR NEW.metrics_path IS DISTINCT FROM OLD.metrics_path
       OR NEW.metrics_hash IS DISTINCT FROM OLD.metrics_hash
       OR NEW.latin_coverage_ok IS DISTINCT FROM OLD.latin_coverage_ok THEN
      RAISE EXCEPTION 'font_asset : fichier, métriques et couverture sont posés par le service'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  -- G5.3 : l'auteur et la date de la déclaration viennent de la session.
  IF TG_OP = 'INSERT'
     OR NEW.embeddable IS DISTINCT FROM OLD.embeddable
     OR NEW.licence_kind IS DISTINCT FROM OLD.licence_kind
     OR NEW.licence_ref IS DISTINCT FROM OLD.licence_ref THEN
    IF azimut.current_user_id() IS NULL THEN
      RAISE EXCEPTION 'font_asset : une déclaration de licence a un auteur' USING ERRCODE = '42501';
    END IF;
    NEW.declared_by := azimut.current_user_id();
    NEW.declared_at := now();
  ELSIF NEW.declared_by IS DISTINCT FROM OLD.declared_by
     OR NEW.declared_at IS DISTINCT FROM OLD.declared_at THEN
    RAISE EXCEPTION 'font_asset : l''auteur d''une déclaration ne se réécrit pas' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER guard_font_asset
  BEFORE INSERT OR UPDATE ON azimut.font_asset
  FOR EACH ROW EXECUTE FUNCTION azimut.guard_font_asset();
CREATE TRIGGER guard_object_lock BEFORE UPDATE OR DELETE ON azimut.font_asset
  FOR EACH ROW EXECUTE FUNCTION azimut.guard_object_lock();

-- ── Cloisonnement (A6.1, A6.2, 0075, 0080), comme les gabarits de face ─────

ALTER TABLE azimut.font_asset ENABLE ROW LEVEL SECURITY;
ALTER TABLE azimut.font_asset FORCE ROW LEVEL SECURITY;
CREATE POLICY font_asset_org_policy ON azimut.font_asset FOR ALL TO authenticated
  USING (org_id IN (SELECT azimut.user_org_ids()))
  WITH CHECK (org_id IN (SELECT azimut.user_org_ids()));
CREATE POLICY role_read ON azimut.font_asset AS RESTRICTIVE FOR SELECT TO authenticated
  USING (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin','designer','owner_rep','operator','auditor'])));
CREATE POLICY role_insert ON azimut.font_asset AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin','designer','operator'])));
CREATE POLICY role_update ON azimut.font_asset AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin','designer','operator'])))
  WITH CHECK (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin','designer','operator'])));
CREATE POLICY role_delete ON azimut.font_asset AS RESTRICTIVE FOR DELETE TO authenticated
  USING (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin','designer','operator'])));
GRANT SELECT, INSERT, UPDATE, DELETE ON azimut.font_asset TO authenticated;

-- ── A6.3 : ce que la chaîne de sécurité pose sur toute table ─────────────

CREATE TRIGGER guard_input BEFORE INSERT OR UPDATE ON azimut.font_asset
  FOR EACH ROW EXECUTE FUNCTION azimut.guard_input();
CREATE TRIGGER rate_write AFTER INSERT OR UPDATE OR DELETE ON azimut.font_asset
  FOR EACH STATEMENT EXECUTE FUNCTION azimut.rate_write();

-- E5.1 et D-4 (0078) : la liste blanche des commandes suit `OWNED_TABLES`.
INSERT INTO azimut.command_table (table_name, modules, can_create, can_update, can_delete) VALUES
  ('font_asset', ARRAY['04-signaletique'], true, true, true);
