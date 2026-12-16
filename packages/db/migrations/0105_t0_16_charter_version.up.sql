-- T-0.16 — un changement de police invalide les rendus qui l'emploient (G5.1,
-- point 4), par la version de la charte. Décisions d'Oss53pa du 16 décembre
-- 2026 (A2.2) :
--
-- - l'invalidation passe par une nouvelle version de charte, déjà dans
--   l'empreinte d'une face (annexe T, §3.1), et non par un huitième élément
--   d'empreinte, que l'annexe exclut ;
-- - cette version est celle de la table d'O16, entière, tenue par la base :
--
--     charter_version (id, org_id, charter_id, version int, created_at)
--
--   `charter.version` (texte, A5.8) reste l'étiquette saisie par
--   l'organisation, et la base ne la réécrit jamais.
--
-- La table est un historique : écrite par la base seule, jamais modifiée ni
-- supprimée par un poste. Chaque charte a une version 1, posée à sa création,
-- ou ici pour les chartes existantes (ajout de lignes, aucune transformée).
-- Quand l'empreinte des métriques d'une police change, chaque charte dont une
-- police la désigne (0104) prend la version suivante, une seule fois même si
-- plusieurs de ses polices la désignent.

CREATE TABLE azimut.charter_version (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES azimut.organization(id) ON DELETE RESTRICT,
  charter_id  uuid NOT NULL,
  version     integer NOT NULL CHECK (version >= 1),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (charter_id, version),
  CONSTRAINT charter_version_charter_id_fkey FOREIGN KEY (org_id, charter_id)
    REFERENCES azimut.charter(org_id, id) ON DELETE CASCADE
);
COMMENT ON CONSTRAINT charter_version_charter_id_fkey ON azimut.charter_version IS 'A6.1 : clé composite par organisation';
CREATE INDEX idx_charter_version_org ON azimut.charter_version(org_id);

ALTER TABLE azimut.charter_version ENABLE ROW LEVEL SECURITY;
ALTER TABLE azimut.charter_version FORCE ROW LEVEL SECURITY;
CREATE POLICY charter_version_org_policy ON azimut.charter_version FOR SELECT TO authenticated
  USING (org_id IN (SELECT azimut.user_org_ids()));
CREATE POLICY role_read ON azimut.charter_version AS RESTRICTIVE FOR SELECT TO authenticated
  USING (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin','designer','owner_rep','operator','auditor'])));
-- A6.2 (0075) : les politiques par rôle, comme sur une table en insertion
-- seule. Restrictives, elles ne donnent rien : aucun poste n'y insère.
CREATE POLICY role_insert ON azimut.charter_version AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin'])));
-- A6.3 (0082) : la garde des entrées, sur toute table.
CREATE TRIGGER guard_input BEFORE INSERT OR UPDATE ON azimut.charter_version
  FOR EACH ROW EXECUTE FUNCTION azimut.guard_input();
-- Lecture seule pour les postes. Les privilèges par défaut du schéma
-- accordent l'écriture à toute table neuve : elle est retirée ici, pour que
-- le refus ne tienne pas au seul défaut de politique.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON azimut.charter_version FROM authenticated;
GRANT SELECT ON azimut.charter_version TO authenticated;

-- ── La version suivante, posée par la base ────────────────────────────────
--
-- Comme le journal (0083) : les fonctions appartiennent à un rôle sans
-- connexion, `azimut_charter_version`, qui ne peut que lire les liens de
-- police et ajouter une version. Leur exécution n'est accordée à personne :
-- un déclencheur n'a pas besoin du droit d'exécuter sa fonction.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'azimut_charter_version') THEN
    CREATE ROLE azimut_charter_version NOLOGIN;
  END IF;
END;
$$;

GRANT USAGE ON SCHEMA azimut TO azimut_charter_version;
GRANT SELECT (org_id, charter_id, font_asset_id) ON azimut.charter_typeface TO azimut_charter_version;
GRANT SELECT (charter_id, version) ON azimut.charter_version TO azimut_charter_version;
GRANT INSERT (org_id, charter_id, version) ON azimut.charter_version TO azimut_charter_version;
CREATE POLICY charter_version_writer_read ON azimut.charter_typeface
  FOR SELECT TO azimut_charter_version USING (true);
CREATE POLICY charter_version_writer_read ON azimut.charter_version
  FOR SELECT TO azimut_charter_version USING (true);
CREATE POLICY charter_version_writer_insert ON azimut.charter_version
  FOR INSERT TO azimut_charter_version WITH CHECK (true);

-- Toutes les chartes désignées sont de l'organisation de l'événement : la
-- clé composite de 0104 l'impose.
CREATE FUNCTION azimut.bump_charter_versions(p_org uuid, p_charter_ids uuid[])
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  INSERT INTO azimut.charter_version (org_id, charter_id, version)
  SELECT p_org, ids.id,
         COALESCE((SELECT max(v.version) FROM azimut.charter_version v WHERE v.charter_id = ids.id), 0) + 1
    FROM (SELECT DISTINCT unnest(p_charter_ids) AS id) ids;
$$;

CREATE FUNCTION azimut.charter_first_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM azimut.bump_charter_versions(NEW.org_id, ARRAY[NEW.id]);
  RETURN NULL;
END;
$$;

CREATE TRIGGER charter_first_version AFTER INSERT ON azimut.charter
  FOR EACH ROW EXECUTE FUNCTION azimut.charter_first_version();

CREATE FUNCTION azimut.font_metrics_changed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM azimut.bump_charter_versions(NEW.org_id, ARRAY(
    SELECT t.charter_id FROM azimut.charter_typeface t
     WHERE t.org_id = NEW.org_id AND t.font_asset_id = NEW.id));
  RETURN NULL;
END;
$$;

CREATE TRIGGER font_metrics_changed AFTER UPDATE OF metrics_hash ON azimut.font_asset
  FOR EACH ROW WHEN (OLD.metrics_hash IS DISTINCT FROM NEW.metrics_hash)
  EXECUTE FUNCTION azimut.font_metrics_changed();

GRANT CREATE ON SCHEMA azimut TO azimut_charter_version;
ALTER FUNCTION azimut.bump_charter_versions(uuid, uuid[]) OWNER TO azimut_charter_version;
ALTER FUNCTION azimut.charter_first_version() OWNER TO azimut_charter_version;
ALTER FUNCTION azimut.font_metrics_changed() OWNER TO azimut_charter_version;
REVOKE CREATE ON SCHEMA azimut FROM azimut_charter_version;
REVOKE ALL ON FUNCTION azimut.bump_charter_versions(uuid, uuid[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION azimut.charter_first_version() FROM PUBLIC;
REVOKE ALL ON FUNCTION azimut.font_metrics_changed() FROM PUBLIC;

-- La version courante d'une charte : celle qui entre dans l'empreinte d'une
-- face (annexe T, §3.1.3). Invocateur : elle ne lit que ce que la session voit.
CREATE FUNCTION azimut.charter_current_version(p_charter_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT max(version) FROM azimut.charter_version WHERE charter_id = p_charter_id;
$$;
GRANT EXECUTE ON FUNCTION azimut.charter_current_version(uuid) TO authenticated;

-- Les chartes existantes reçoivent leur version 1, posée ici par la
-- migration elle-même.
INSERT INTO azimut.charter_version (org_id, charter_id, version)
SELECT org_id, id, 1 FROM azimut.charter;
