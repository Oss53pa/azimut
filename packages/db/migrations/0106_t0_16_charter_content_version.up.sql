-- T-0.16, suite — toute modification du contenu d'une charte la fait passer à
-- la version suivante (O16). Décision d'Oss53pa du 16 décembre 2026.
--
-- L'empreinte d'une face ne porte de la charte que son identifiant et sa
-- version (annexe T) ; le cahier veut qu'une charte qui change rende ses faces
-- périmées (L4, « La charte change de version ») et que modifier la version
-- de la charte change l'empreinte (annexe T, critère de sensibilité).
-- 0105 ne posait une version que pour des métriques de police nouvelles : une
-- couleur, une règle, un terme du lexique ou une police reliée changeait la
-- charte sans changer l'empreinte.
--
-- Ici, une instruction qui insère, modifie ou supprime des lignes de
-- `charter_color`, `charter_typeface`, `charter_rule` ou `lexicon_term` fait
-- passer chaque charte touchée à la version suivante, une seule fois par
-- instruction. Une ligne réécrite à l'identique ne compte pas. Une ligne
-- déplacée d'une charte à l'autre fait passer les deux. Une charte supprimée
-- (ses lignes partent en cascade) ne reçoit rien.
--
-- `bump_charter_versions` est réécrite : elle sérialise les versions d'une
-- même charte (deux postes qui modifient la même charte ne se disputent plus
-- le même numéro) et ignore une charte qui n'existe plus.

GRANT SELECT (id) ON azimut.charter TO azimut_charter_version;
CREATE POLICY charter_version_writer_read ON azimut.charter
  FOR SELECT TO azimut_charter_version USING (true);

CREATE OR REPLACE FUNCTION azimut.bump_charter_versions(p_org uuid, p_charter_ids uuid[])
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  target uuid;
BEGIN
  FOR target IN
    SELECT DISTINCT u.id FROM unnest(p_charter_ids) AS u(id) WHERE u.id IS NOT NULL ORDER BY u.id
  LOOP
    -- Un verrou par charte, jusqu'à la fin de la transaction : le numéro
    -- suivant est lu après la dernière version validée.
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended('azimut.charter_version:' || target::text, 0));
    CONTINUE WHEN NOT EXISTS (SELECT 1 FROM azimut.charter c WHERE c.id = target);
    INSERT INTO azimut.charter_version (org_id, charter_id, version)
    SELECT p_org, target,
           COALESCE((SELECT max(v.version) FROM azimut.charter_version v WHERE v.charter_id = target), 0) + 1;
  END LOOP;
END;
$$;

-- Une fonction pour les quatre tables, un déclencheur par événement : une
-- table de transition ne se déclare que pour un seul événement.
CREATE FUNCTION azimut.charter_content_changed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  touched record;
BEGIN
  IF TG_OP = 'INSERT' THEN
    FOR touched IN
      SELECT n.org_id, array_agg(DISTINCT n.charter_id) AS ids FROM new_rows n GROUP BY n.org_id ORDER BY n.org_id
    LOOP
      PERFORM azimut.bump_charter_versions(touched.org_id, touched.ids);
    END LOOP;
  ELSIF TG_OP = 'DELETE' THEN
    FOR touched IN
      SELECT o.org_id, array_agg(DISTINCT o.charter_id) AS ids FROM old_rows o GROUP BY o.org_id ORDER BY o.org_id
    LOOP
      PERFORM azimut.bump_charter_versions(touched.org_id, touched.ids);
    END LOOP;
  ELSE
    FOR touched IN
      SELECT c.org_id, array_agg(DISTINCT c.charter_id) AS ids
        FROM (
          SELECT o.org_id, o.charter_id FROM old_rows o JOIN new_rows n ON n.id = o.id
           WHERE to_jsonb(o) IS DISTINCT FROM to_jsonb(n)
          UNION
          SELECT n.org_id, n.charter_id FROM old_rows o JOIN new_rows n ON n.id = o.id
           WHERE to_jsonb(o) IS DISTINCT FROM to_jsonb(n)
        ) c
       GROUP BY c.org_id ORDER BY c.org_id
    LOOP
      PERFORM azimut.bump_charter_versions(touched.org_id, touched.ids);
    END LOOP;
  END IF;
  RETURN NULL;
END;
$$;

GRANT CREATE ON SCHEMA azimut TO azimut_charter_version;
ALTER FUNCTION azimut.charter_content_changed() OWNER TO azimut_charter_version;
REVOKE CREATE ON SCHEMA azimut FROM azimut_charter_version;
REVOKE ALL ON FUNCTION azimut.charter_content_changed() FROM PUBLIC;
REVOKE ALL ON FUNCTION azimut.bump_charter_versions(uuid, uuid[]) FROM PUBLIC;

CREATE TRIGGER charter_content_inserted AFTER INSERT ON azimut.charter_color
  REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION azimut.charter_content_changed();
CREATE TRIGGER charter_content_updated AFTER UPDATE ON azimut.charter_color
  REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION azimut.charter_content_changed();
CREATE TRIGGER charter_content_deleted AFTER DELETE ON azimut.charter_color
  REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION azimut.charter_content_changed();

CREATE TRIGGER charter_content_inserted AFTER INSERT ON azimut.charter_typeface
  REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION azimut.charter_content_changed();
CREATE TRIGGER charter_content_updated AFTER UPDATE ON azimut.charter_typeface
  REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION azimut.charter_content_changed();
CREATE TRIGGER charter_content_deleted AFTER DELETE ON azimut.charter_typeface
  REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION azimut.charter_content_changed();

CREATE TRIGGER charter_content_inserted AFTER INSERT ON azimut.charter_rule
  REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION azimut.charter_content_changed();
CREATE TRIGGER charter_content_updated AFTER UPDATE ON azimut.charter_rule
  REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION azimut.charter_content_changed();
CREATE TRIGGER charter_content_deleted AFTER DELETE ON azimut.charter_rule
  REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION azimut.charter_content_changed();

CREATE TRIGGER charter_content_inserted AFTER INSERT ON azimut.lexicon_term
  REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION azimut.charter_content_changed();
CREATE TRIGGER charter_content_updated AFTER UPDATE ON azimut.lexicon_term
  REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION azimut.charter_content_changed();
CREATE TRIGGER charter_content_deleted AFTER DELETE ON azimut.lexicon_term
  REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION azimut.charter_content_changed();
