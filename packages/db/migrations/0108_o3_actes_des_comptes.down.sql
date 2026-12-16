-- Retour de 0108 : les actes et le hook, et les droits du rôle des membres.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_auth_admin') THEN
    REVOKE EXECUTE ON FUNCTION azimut.access_token_hook(jsonb) FROM supabase_auth_admin;
    REVOKE USAGE ON SCHEMA azimut FROM supabase_auth_admin;
  END IF;
END;
$$;

DROP FUNCTION azimut.access_token_hook(jsonb);
DROP FUNCTION azimut.record_account_reset(uuid, uuid, text);
DROP FUNCTION azimut.accept_invitation(text);
DROP FUNCTION azimut.invitation_preview(text);
DROP FUNCTION azimut.revoke_invitation(uuid);
DROP FUNCTION azimut.create_invitation(uuid, text, text);
DROP FUNCTION azimut.invitation_token_hash(text);

DROP FUNCTION azimut.deactivate_member(uuid, uuid);

DROP POLICY level_presence_membership_admin ON azimut.level_presence;
DROP POLICY object_lock_membership_admin ON azimut.object_lock;
REVOKE SELECT, DELETE ON azimut.level_presence FROM azimut_membership_admin;
REVOKE SELECT, DELETE ON azimut.object_lock FROM azimut_membership_admin;
REVOKE SELECT (id, name) ON azimut.organization FROM azimut_membership_admin;
DROP POLICY org_security_setting_membership_admin ON azimut.org_security_setting;
REVOKE SELECT ON azimut.security_setting, azimut.org_security_setting FROM azimut_membership_admin;
REVOKE EXECUTE ON FUNCTION azimut.write_audit(uuid, text, text, uuid, jsonb, jsonb) FROM azimut_membership_admin;
DROP POLICY user_invitation_membership_admin_all ON azimut.user_invitation;
REVOKE SELECT, INSERT, UPDATE, DELETE ON azimut.user_invitation FROM azimut_membership_admin;
