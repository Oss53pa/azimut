-- Retour de 0097. Les entrées déjà écrites restent : le journal est en
-- insertion seule (A12.3) ; seuls les déclencheurs et leurs fonctions s'en vont.
DO $$
DECLARE
  t text;
BEGIN
  FOR t IN
    SELECT c.relname
    FROM pg_trigger g
    JOIN pg_class c ON c.oid = g.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'azimut' AND g.tgname = 'audit_soft_delete'
    ORDER BY c.relname
  LOOP
    EXECUTE format('DROP TRIGGER audit_soft_delete ON azimut.%I', t);
  END LOOP;
END;
$$;
DROP FUNCTION azimut.audit_soft_delete();
DROP TRIGGER audit_kiosk_package ON azimut.kiosk_package;
DROP FUNCTION azimut.audit_kiosk_package();
DROP TRIGGER audit_rules_binding ON azimut.site_rules_binding;
DROP FUNCTION azimut.audit_rules_binding();
DROP TRIGGER audit_approval ON azimut.approval;
DROP FUNCTION azimut.audit_approval();
DROP FUNCTION azimut.audit_actor();
