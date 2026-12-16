-- Retour de 0106. Les versions déjà posées restent : elles sont un historique
-- valide, que 0105 sait lire ; aucune donnée n'est retirée.

DROP TRIGGER charter_content_inserted ON azimut.lexicon_term;
DROP TRIGGER charter_content_updated ON azimut.lexicon_term;
DROP TRIGGER charter_content_deleted ON azimut.lexicon_term;
DROP TRIGGER charter_content_inserted ON azimut.charter_rule;
DROP TRIGGER charter_content_updated ON azimut.charter_rule;
DROP TRIGGER charter_content_deleted ON azimut.charter_rule;
DROP TRIGGER charter_content_inserted ON azimut.charter_typeface;
DROP TRIGGER charter_content_updated ON azimut.charter_typeface;
DROP TRIGGER charter_content_deleted ON azimut.charter_typeface;
DROP TRIGGER charter_content_inserted ON azimut.charter_color;
DROP TRIGGER charter_content_updated ON azimut.charter_color;
DROP TRIGGER charter_content_deleted ON azimut.charter_color;
DROP FUNCTION azimut.charter_content_changed();

CREATE OR REPLACE FUNCTION azimut.bump_charter_versions(p_org uuid, p_charter_ids uuid[])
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
REVOKE ALL ON FUNCTION azimut.bump_charter_versions(uuid, uuid[]) FROM PUBLIC;

DROP POLICY charter_version_writer_read ON azimut.charter;
REVOKE SELECT (id) ON azimut.charter FROM azimut_charter_version;
