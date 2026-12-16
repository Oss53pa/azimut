-- AUTH.7 — O3, suite de 0107 : les actes du cycle de vie des comptes, et la
-- décision rendue au service d'authentification. Décisions d'Oss53pa du
-- 16 décembre 2026 : voir l'en-tête de 0107.
--
-- Additive : des fonctions neuves et des droits accordés au rôle sans
-- connexion des membres (A2.2, point 7).

-- La réinitialisation n'écrit aucune ligne d'Azimut : sa fonction écrit
-- l'entrée elle-même. Le droit est donné au rôle sans connexion des membres,
-- jamais à un poste.
GRANT EXECUTE ON FUNCTION azimut.write_audit(uuid, text, text, uuid, jsonb, jsonb) TO azimut_membership_admin;

-- ── Les actes ──────────────────────────────────────────────────────────
--
-- Tous appartiennent à `azimut_membership_admin` (0075). Un refus d'autorité
-- et une cible absente rendent le même `EDIT.WRITE_REFUSED` (A6.1).

GRANT SELECT, INSERT, UPDATE, DELETE ON azimut.user_invitation TO azimut_membership_admin;
CREATE POLICY user_invitation_membership_admin_all ON azimut.user_invitation
  FOR ALL TO azimut_membership_admin USING (true) WITH CHECK (true);
GRANT SELECT (id, name) ON azimut.organization TO azimut_membership_admin;
GRANT SELECT ON azimut.security_setting, azimut.org_security_setting TO azimut_membership_admin;
CREATE POLICY org_security_setting_membership_admin ON azimut.org_security_setting
  FOR SELECT TO azimut_membership_admin USING (true);
GRANT SELECT, DELETE ON azimut.object_lock TO azimut_membership_admin;
GRANT SELECT, DELETE ON azimut.level_presence TO azimut_membership_admin;
CREATE POLICY object_lock_membership_admin ON azimut.object_lock
  FOR ALL TO azimut_membership_admin USING (true);
CREATE POLICY level_presence_membership_admin ON azimut.level_presence
  FOR ALL TO azimut_membership_admin USING (true);

CREATE FUNCTION azimut.invitation_token_hash(p_token text)
RETURNS text
LANGUAGE sql IMMUTABLE
SET search_path = ''
AS $$
  SELECT encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
$$;

-- Inviter : rend le jeton, une seule fois. Réservé à l'`admin`.
CREATE FUNCTION azimut.create_invitation(p_org uuid, p_email text, p_role text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ttl numeric;
  v_token text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  v_email text := lower(btrim(coalesce(p_email, '')));
BEGIN
  IF NOT azimut.is_org_admin(p_org) THEN
    RAISE EXCEPTION 'EDIT.WRITE_REFUSED' USING ERRCODE = '42501';
  END IF;
  v_ttl := azimut.security_setting_value(p_org, 'account.invitation_ttl');
  IF v_ttl IS NULL OR v_ttl <= 0 THEN
    RAISE EXCEPTION 'create_invitation : seuil account.invitation_ttl absent';
  END IF;
  DELETE FROM azimut.user_invitation i
  WHERE i.org_id = p_org AND i.email = v_email AND i.accepted_at IS NULL;
  INSERT INTO azimut.user_invitation (org_id, email, role, token_hash, expires_at)
  VALUES (p_org, v_email, p_role, azimut.invitation_token_hash(v_token),
          now() + make_interval(secs => v_ttl::double precision));
  RETURN v_token;
END;
$$;

-- Retirer une invitation en attente : son lien cesse de valoir. Réservé à
-- l'`admin` ; une invitation acceptée ne se retire pas.
CREATE FUNCTION azimut.revoke_invitation(p_invitation uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_org uuid;
BEGIN
  SELECT i.org_id INTO v_org FROM azimut.user_invitation i
  WHERE i.id = p_invitation AND i.accepted_at IS NULL;
  IF v_org IS NULL OR NOT azimut.is_org_admin(v_org) THEN
    RAISE EXCEPTION 'EDIT.WRITE_REFUSED' USING ERRCODE = '42501';
  END IF;
  DELETE FROM azimut.user_invitation WHERE id = p_invitation;
END;
$$;

-- Ce que montre un lien valide : l'organisation, le rôle, l'adresse invitée.
-- Un jeton inconnu, expiré ou déjà employé ne rend rien, sans distinction.
CREATE FUNCTION azimut.invitation_preview(p_token text)
RETURNS TABLE (organization_name text, role text, email text, expires_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT o.name, i.role, i.email, i.expires_at
  FROM azimut.user_invitation i
  JOIN azimut.organization o ON o.id = i.org_id
  WHERE char_length(coalesce(p_token, '')) = 64
    AND i.token_hash = azimut.invitation_token_hash(p_token)
    AND i.accepted_at IS NULL AND i.expires_at > now()
$$;

-- Accepter : sous l'identité du compte connecté, dont l'adresse doit être
-- celle de l'invitation. Le lien ne sert qu'une fois. Un rattachement
-- existant, désactivé ou non, reprend le rôle de l'invitation et redevient
-- actif : c'est la seule voie de réactivation.
CREATE FUNCTION azimut.accept_invitation(p_token text)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_me uuid := azimut.current_user_id();
  v_email text := lower(azimut.request_claims() ->> 'email');
  v_inv azimut.user_invitation;
BEGIN
  SELECT * INTO v_inv FROM azimut.user_invitation i
  WHERE char_length(coalesce(p_token, '')) = 64
    AND i.token_hash = azimut.invitation_token_hash(p_token)
    AND i.accepted_at IS NULL AND i.expires_at > now()
  FOR UPDATE;
  IF v_me IS NULL OR v_inv.id IS NULL OR v_email IS NULL OR v_email <> v_inv.email THEN
    RAISE EXCEPTION 'ACCOUNT.INVITATION_INVALID' USING ERRCODE = '42501';
  END IF;
  UPDATE azimut.user_invitation SET accepted_at = now() WHERE id = v_inv.id;
  INSERT INTO azimut.membership (org_id, user_id, role) VALUES (v_inv.org_id, v_me, v_inv.role)
  ON CONFLICT (org_id, user_id) DO UPDATE SET role = EXCLUDED.role, deactivated_at = NULL;
  RETURN v_inv.org_id;
END;
$$;

-- Désactiver : jamais supprimer (M00.PL4). Ses verrous et sa présence
-- tombent. Réservé à l'`admin` ; le dernier administrateur actif ne se
-- désactive pas.
CREATE FUNCTION azimut.deactivate_member(p_org uuid, p_user uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT azimut.is_org_admin(p_org) OR NOT EXISTS (
    SELECT 1 FROM azimut.membership m
    WHERE m.org_id = p_org AND m.user_id = p_user AND m.deactivated_at IS NULL
  ) THEN
    RAISE EXCEPTION 'EDIT.WRITE_REFUSED' USING ERRCODE = '42501';
  END IF;
  PERFORM azimut.guard_last_admin(p_org, p_user);
  UPDATE azimut.membership SET deactivated_at = now()
  WHERE org_id = p_org AND user_id = p_user;
  DELETE FROM azimut.object_lock WHERE org_id = p_org AND holder_id = p_user;
  DELETE FROM azimut.level_presence WHERE org_id = p_org AND user_id = p_user;
END;
$$;

-- Journaliser une réinitialisation, avant que la fonction serveur ne
-- l'exécute auprès du service d'authentification. Réservé à l'`admin`, et
-- seulement pour un membre actif de son organisation.
CREATE FUNCTION azimut.record_account_reset(p_org uuid, p_user uuid, p_kind text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_membership uuid;
BEGIN
  SELECT m.id INTO v_membership FROM azimut.membership m
  WHERE m.org_id = p_org AND m.user_id = p_user AND m.deactivated_at IS NULL;
  IF NOT azimut.is_org_admin(p_org) OR v_membership IS NULL
     OR p_kind IS NULL OR p_kind NOT IN ('password', 'mfa') THEN
    RAISE EXCEPTION 'EDIT.WRITE_REFUSED' USING ERRCODE = '42501';
  END IF;
  PERFORM azimut.write_audit(p_org, 'account.' || p_kind || '_reset', 'membership', v_membership,
    NULL, jsonb_build_object('user_id', p_user));
END;
$$;

-- Le service d'authentification appelle cette fonction avant de délivrer un
-- jeton, à la connexion comme au rafraîchissement. Un compte dont tous les
-- rattachements sont désactivés est refusé ; un compte sans rattachement,
-- celui qui vient d'accepter une invitation, ne l'est pas : il ne voit rien
-- (T-0.5). Un compte désactivé partout qu'un administrateur réinvite ne l'est
-- pas non plus tant que l'invitation vaut : sans jeton, il ne pourrait pas
-- l'accepter, et la réinvitation est la seule voie de réactivation. Ce jeton
-- ne lui ouvre rien d'autre, aucun rattachement n'étant actif. Le message ne
-- dit rien de plus que le refus.
CREATE FUNCTION azimut.access_token_hook(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user uuid := nullif(event ->> 'user_id', '')::uuid;
  v_email text := lower(event -> 'claims' ->> 'email');
BEGIN
  IF EXISTS (SELECT 1 FROM azimut.membership m WHERE m.user_id = v_user)
     AND NOT EXISTS (SELECT 1 FROM azimut.membership m WHERE m.user_id = v_user AND m.deactivated_at IS NULL)
     AND NOT EXISTS (SELECT 1 FROM azimut.user_invitation i
                     WHERE i.email = v_email AND i.accepted_at IS NULL AND i.expires_at > now()) THEN
    RETURN jsonb_build_object('error',
      jsonb_build_object('http_code', 403, 'message', 'ACCOUNT.DEACTIVATED'));
  END IF;
  RETURN jsonb_build_object('claims', event -> 'claims');
END;
$$;

GRANT CREATE ON SCHEMA azimut TO azimut_membership_admin;
ALTER FUNCTION azimut.create_invitation(uuid, text, text) OWNER TO azimut_membership_admin;
ALTER FUNCTION azimut.revoke_invitation(uuid) OWNER TO azimut_membership_admin;
ALTER FUNCTION azimut.invitation_preview(text) OWNER TO azimut_membership_admin;
ALTER FUNCTION azimut.accept_invitation(text) OWNER TO azimut_membership_admin;
ALTER FUNCTION azimut.deactivate_member(uuid, uuid) OWNER TO azimut_membership_admin;
ALTER FUNCTION azimut.record_account_reset(uuid, uuid, text) OWNER TO azimut_membership_admin;
ALTER FUNCTION azimut.access_token_hook(jsonb) OWNER TO azimut_membership_admin;
REVOKE CREATE ON SCHEMA azimut FROM azimut_membership_admin;

REVOKE ALL ON FUNCTION azimut.create_invitation(uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION azimut.revoke_invitation(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION azimut.invitation_preview(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION azimut.accept_invitation(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION azimut.deactivate_member(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION azimut.record_account_reset(uuid, uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION azimut.access_token_hook(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION azimut.create_invitation(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION azimut.revoke_invitation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION azimut.invitation_preview(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION azimut.accept_invitation(text) TO authenticated;
GRANT EXECUTE ON FUNCTION azimut.deactivate_member(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION azimut.record_account_reset(uuid, uuid, text) TO authenticated;

-- Le rôle du service d'authentification, là où il existe (installation
-- Supabase, ou base de `monter-base-authentification.sh`). Ailleurs, rien.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_auth_admin') THEN
    GRANT USAGE ON SCHEMA azimut TO supabase_auth_admin;
    GRANT EXECUTE ON FUNCTION azimut.access_token_hook(jsonb) TO supabase_auth_admin;
  END IF;
END;
$$;
