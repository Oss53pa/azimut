-- A12.3 — les quatre autres événements journalisés au minimum, en base.
--
-- « Sont journalisés au minimum : validation ou rejet d'un bon à tirer,
-- changement de paquet de règles rattaché à un site, publication d'un
-- paquet de borne, suppression logique d'une entité, changement de rôle
-- d'un membre. » Le dernier l'est depuis 0096. Les quatre autres le sont
-- ici, par des déclencheurs : le journal ne dépend d'aucune convention
-- applicative, et un chemin qui écrit sans passer par l'application est
-- journalisé de même.
--
--   · bon à tirer : chaque décision insérée dans `approval` ;
--   · paquet de règles : chaque rattachement, remplacement ou retrait dans
--     `site_rules_binding` ;
--   · paquet de borne : chaque paquet enregistré dans `kiosk_package`, seule
--     trace en base de sa publication ;
--   · suppression logique : chaque passage de `deleted_at` de nul à une
--     date, sur toute table du schéma qui porte la colonne à ce jour.
--
-- Chaque entrée est écrite sous le rôle qui fait le geste, au nom de
-- l'utilisateur courant : la politique d'insertion de 0076 s'applique telle
-- quelle. Elle ne porte que des identifiants et des valeurs d'état (A12.1).
--
-- Aucune colonne, aucune ligne existante : des fonctions et des déclencheurs.

-- L'auteur d'une entrée : l'utilisateur courant, ou personne quand le rôle
-- qui écrit ne peut pas interroger la plateforme (voir 0096).
CREATE FUNCTION azimut.audit_actor()
RETURNS uuid
LANGUAGE plpgsql STABLE AS $$
BEGIN
  RETURN azimut.current_user_id();
EXCEPTION WHEN insufficient_privilege THEN
  RETURN NULL;
END;
$$;

-- ── Bon à tirer ────────────────────────────────────────────────────────────

CREATE FUNCTION azimut.audit_approval()
RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO azimut.audit_log (org_id, actor_id, action, entity, entity_id, before, after)
  VALUES (
    NEW.org_id, azimut.audit_actor(), 'approval.decided', 'approval', NEW.id, NULL,
    jsonb_build_object('proof_id', NEW.proof_id, 'decision', NEW.decision, 'signature_hash', NEW.signature_hash)
  );
  RETURN NULL;
END;
$$;

CREATE TRIGGER audit_approval
  AFTER INSERT ON azimut.approval
  FOR EACH ROW EXECUTE FUNCTION azimut.audit_approval();

-- ── Paquet de règles rattaché à un site ───────────────────────────────────

CREATE FUNCTION azimut.audit_rules_binding()
RETURNS TRIGGER
LANGUAGE plpgsql AS $$
DECLARE
  row_before jsonb := CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE
    jsonb_build_object('site_id', OLD.site_id, 'role', OLD.role, 'rules_pack_id', OLD.rules_pack_id) END;
  row_after jsonb := CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE
    jsonb_build_object('site_id', NEW.site_id, 'role', NEW.role, 'rules_pack_id', NEW.rules_pack_id) END;
  target azimut.site_rules_binding := CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
BEGIN
  IF TG_OP = 'UPDATE' AND row_before = row_after THEN
    RETURN NULL;
  END IF;
  INSERT INTO azimut.audit_log (org_id, actor_id, action, entity, entity_id, before, after)
  VALUES (
    target.org_id, azimut.audit_actor(), 'site_rules_binding.changed', 'site_rules_binding',
    target.id, row_before, row_after
  );
  RETURN NULL;
END;
$$;

CREATE TRIGGER audit_rules_binding
  AFTER INSERT OR UPDATE OR DELETE ON azimut.site_rules_binding
  FOR EACH ROW EXECUTE FUNCTION azimut.audit_rules_binding();

-- ── Paquet de borne ────────────────────────────────────────────────────────

CREATE FUNCTION azimut.audit_kiosk_package()
RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO azimut.audit_log (org_id, actor_id, action, entity, entity_id, before, after)
  VALUES (
    NEW.org_id, azimut.audit_actor(), 'kiosk_package.published', 'kiosk_package', NEW.id, NULL,
    jsonb_build_object('site_id', NEW.site_id, 'version', NEW.version, 'content_hash', NEW.content_hash)
  );
  RETURN NULL;
END;
$$;

CREATE TRIGGER audit_kiosk_package
  AFTER INSERT ON azimut.kiosk_package
  FOR EACH ROW EXECUTE FUNCTION azimut.audit_kiosk_package();

-- ── Suppression logique ────────────────────────────────────────────────────

CREATE FUNCTION azimut.audit_soft_delete()
RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO azimut.audit_log (org_id, actor_id, action, entity, entity_id, before, after)
  VALUES (
    NEW.org_id, azimut.audit_actor(), 'entity.soft_deleted', TG_TABLE_NAME, NEW.id, NULL,
    jsonb_build_object('deleted_at', NEW.deleted_at)
  );
  RETURN NULL;
END;
$$;

DO $$
DECLARE
  t text;
BEGIN
  FOR t IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'deleted_at' AND NOT a.attisdropped
    WHERE n.nspname = 'azimut' AND c.relkind IN ('r', 'p')
    ORDER BY c.relname
  LOOP
    EXECUTE format(
      'CREATE TRIGGER audit_soft_delete AFTER UPDATE OF deleted_at ON azimut.%I '
      'FOR EACH ROW WHEN (OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL) '
      'EXECUTE FUNCTION azimut.audit_soft_delete()', t);
  END LOOP;
END;
$$;
