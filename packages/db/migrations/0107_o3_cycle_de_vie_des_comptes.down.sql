-- Retour de 0107. Une invitation ou une désactivation est un historique que le
-- retour perdrait : il s'arrête s'il en existe (A2.2, point 7).
DO $$
DECLARE
  invitations bigint;
  deactivated bigint;
BEGIN
  SELECT count(*) INTO invitations FROM azimut.user_invitation;
  SELECT count(*) INTO deactivated FROM azimut.membership WHERE deactivated_at IS NOT NULL;
  IF invitations > 0 OR deactivated > 0 THEN
    RAISE EXCEPTION 'azimut porte % invitation(s) et % rattachement(s) désactivé(s) ; le retour les perdrait (A2.2, point 7).',
      invitations, deactivated;
  END IF;
END;
$$;

DROP TRIGGER audit_lifecycle ON azimut.membership;
DROP FUNCTION azimut.audit_membership_lifecycle();
DROP TABLE azimut.user_invitation;
DROP FUNCTION azimut.audit_invitation();

CREATE OR REPLACE FUNCTION azimut.guard_last_admin(p_org uuid, p_user uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM azimut.membership m
    WHERE m.org_id = p_org AND m.user_id = p_user AND m.role = 'admin'
  ) AND NOT EXISTS (
    SELECT 1 FROM azimut.membership m
    WHERE m.org_id = p_org AND m.role = 'admin' AND m.user_id <> p_user
  ) THEN
    RAISE EXCEPTION 'ACCOUNT.LAST_ADMIN' USING ERRCODE = 'P0001';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION azimut.is_org_admin(p_org uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT azimut.session_is_strong() AND EXISTS (
    SELECT 1 FROM azimut.membership m
    WHERE m.org_id = p_org AND m.user_id = azimut.current_user_id() AND m.role = 'admin'
  )
$$;

CREATE OR REPLACE FUNCTION azimut.user_org_ids_with_role(p_roles text[])
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT m.org_id FROM azimut.membership m
  WHERE m.user_id = azimut.current_user_id() AND m.role = ANY (p_roles)
    AND azimut.membership_is_effective(m.role)
$$;

CREATE OR REPLACE FUNCTION azimut.user_org_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT org_id FROM azimut.membership
  WHERE user_id = azimut.current_user_id() AND azimut.membership_is_effective(role);
$$;

ALTER TABLE azimut.membership DROP COLUMN deactivated_at;

DELETE FROM azimut.security_setting WHERE key = 'account.invitation_ttl';
