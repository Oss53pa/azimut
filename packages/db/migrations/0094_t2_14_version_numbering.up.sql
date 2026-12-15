-- T-2.14 — le numéro d'une version de support est attribué par la base.
-- Décision d'Oss53pa du 15 décembre 2026 (« La base ») : le cahier ne dit pas
-- qui numérote, et rien n'interdisait deux versions de même numéro pour un
-- support ; seule la validation le signalait après coup
-- (DATA.PROOF_DUPLICATE_VERSION).
--
--   1. À l'insertion, le numéro est le suivant du support ; celui que
--      l'écrivain propose est ignoré. Les insertions concurrentes sur un même
--      support sont sérialisées par un verrou de transaction.
--   2. Un support n'a qu'une version ouverte à la fois : un brouillon ou une
--      version en revue en interdit une nouvelle. Une correction d'une version
--      approuvée en crée une nouvelle (D9.1, M04.G7), pas deux.
--   3. Un même numéro ne peut exister deux fois pour un support.
--
-- A2.2, point 7 : aucune ligne n'est renumérotée. Une base qui porte déjà des
-- doublons arrête la migration.

DO $$
DECLARE
  duplicated bigint;
BEGIN
  SELECT count(*) INTO duplicated FROM (
    SELECT support_id, version FROM azimut.support_version
    GROUP BY support_id, version HAVING count(*) > 1
  ) d;
  IF duplicated > 0 THEN
    RAISE EXCEPTION
      'azimut.support_version porte % numéro(s) en double. Leur renumérotation est une décision à prendre avant cette migration (A2.2, point 7).',
      duplicated;
  END IF;
END;
$$;

ALTER TABLE azimut.support_version
  ADD CONSTRAINT support_version_number_unique UNIQUE (support_id, version);

-- L'écrivain n'a plus à proposer de numéro : la valeur par défaut n'est
-- qu'une place, remplacée par le déclencheur avant toute écriture.
ALTER TABLE azimut.support_version ALTER COLUMN version SET DEFAULT 0;

-- Sous l'identité de l'écrivain (FORCE ROW LEVEL SECURITY, 0071) : il voit
-- les versions de son organisation, donc toutes celles du support.
CREATE FUNCTION azimut.number_support_version()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  open_count integer;
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('azimut.support_version:' || NEW.support_id::text, 0));
  SELECT count(*) INTO open_count FROM azimut.support_version
   WHERE support_id = NEW.support_id AND state IN ('draft', 'in_review');
  IF open_count > 0 THEN
    RAISE EXCEPTION 'le support a déjà une version ouverte (brouillon ou en revue)'
      USING ERRCODE = '23514';
  END IF;
  SELECT COALESCE(max(version), 0) + 1 INTO NEW.version FROM azimut.support_version
   WHERE support_id = NEW.support_id;
  RETURN NEW;
END;
$$;

-- Le nom place ce déclencheur après `guard_support_version_transition`
-- (ordre alphabétique) : une version qui ne naît pas brouillon est refusée
-- pour ce motif d'abord.
CREATE TRIGGER number_support_version
  BEFORE INSERT ON azimut.support_version
  FOR EACH ROW EXECUTE FUNCTION azimut.number_support_version();

-- Le numéro ne change plus après l'insertion.
CREATE FUNCTION azimut.guard_support_version_number()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.version IS DISTINCT FROM OLD.version OR NEW.support_id IS DISTINCT FROM OLD.support_id THEN
    RAISE EXCEPTION 'le numéro et le support d''une version sont fixés à sa création'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER guard_support_version_number
  BEFORE UPDATE OF version, support_id ON azimut.support_version
  FOR EACH ROW EXECUTE FUNCTION azimut.guard_support_version_number();
