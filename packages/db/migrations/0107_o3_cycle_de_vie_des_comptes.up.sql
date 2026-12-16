-- AUTH.7 — O3, cycle de vie des comptes : invitation, activation,
-- réinitialisation journalisée, désactivation sans suppression.
--
-- Décisions d'Oss53pa du 16 décembre 2026 (A2.2) :
--
-- - la désactivation est **par organisation** : `membership.deactivated_at`,
--   colonne absente d'A5.1 (écart noté pour l'éditeur). Un membre désactivé ne
--   voit plus rien de cette organisation ; son rattachement reste, et avec lui
--   ses approbations et son journal attribués (M00.PL4). Le compte n'est
--   refusé à la connexion que s'il ne lui reste aucun rattachement actif, ce
--   que décide la base au moment où le service d'authentification délivre un
--   jeton (`access_token_hook`). L'administrateur d'une organisation n'apprend
--   donc rien des autres rattachements du compte, et ne coupe pas son accès
--   à une autre organisation (A6.1) ;
-- - le lien d'invitation est rendu à l'administrateur, qui le transmet ; aucun
--   courriel n'est envoyé ;
-- - la durée de validité d'un lien est un seuil de `security_setting`,
--   `account.invitation_ttl`, 72 heures, non surchargeable.
--
-- La table `user_invitation` est celle d'O16, colonne pour colonne. Le jeton
-- n'est jamais stocké : seule son empreinte SHA-256 l'est, et le jeton n'est
-- rendu qu'une fois, à la création. Il porte 244 bits d'aléa
-- (`gen_random_uuid()`, générateur cryptographique du serveur).
--
-- Additive : une colonne nullable, une table, des fonctions et des
-- déclencheurs neufs ; quatre fonctions d'appartenance réécrites pour ignorer
-- un rattachement désactivé. Aucune ligne existante n'est transformée
-- (A2.2, point 7).

-- ── 1. Le seuil ───────────────────────────────────────────────────────────

INSERT INTO azimut.security_setting (key, value, unit, org_overridable, source_ref, description) VALUES
  ('account.invitation_ttl', 259200, 'seconds', false,
   'O3 ; décision d''Oss53pa du 16 décembre 2026', 'Durée de validité d''un lien d''invitation');

-- ── 2. La désactivation d'un rattachement ─────────────────────────────────

ALTER TABLE azimut.membership ADD COLUMN deactivated_at timestamptz;

CREATE OR REPLACE FUNCTION azimut.user_org_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT org_id FROM azimut.membership
  WHERE user_id = azimut.current_user_id() AND deactivated_at IS NULL
    AND azimut.membership_is_effective(role);
$$;

CREATE OR REPLACE FUNCTION azimut.user_org_ids_with_role(p_roles text[])
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT m.org_id FROM azimut.membership m
  WHERE m.user_id = azimut.current_user_id() AND m.role = ANY (p_roles)
    AND m.deactivated_at IS NULL AND azimut.membership_is_effective(m.role)
$$;

CREATE OR REPLACE FUNCTION azimut.is_org_admin(p_org uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT azimut.session_is_strong() AND EXISTS (
    SELECT 1 FROM azimut.membership m
    WHERE m.org_id = p_org AND m.user_id = azimut.current_user_id() AND m.role = 'admin'
      AND m.deactivated_at IS NULL
  )
$$;

-- Le dernier administrateur actif ne se destitue pas, ne se retire pas et ne
-- se désactive pas (O3).
CREATE OR REPLACE FUNCTION azimut.guard_last_admin(p_org uuid, p_user uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM azimut.membership m
    WHERE m.org_id = p_org AND m.user_id = p_user AND m.role = 'admin' AND m.deactivated_at IS NULL
  ) AND NOT EXISTS (
    SELECT 1 FROM azimut.membership m
    WHERE m.org_id = p_org AND m.role = 'admin' AND m.user_id <> p_user AND m.deactivated_at IS NULL
  ) THEN
    RAISE EXCEPTION 'ACCOUNT.LAST_ADMIN' USING ERRCODE = 'P0001';
  END IF;
END;
$$;

-- ── 3. `user_invitation` (O16) ────────────────────────────────────────────
--
-- Constantes de forme, sans origine normative : une adresse de 254
-- caractères au plus (longueur utile d'un chemin SMTP), en minuscules.

CREATE TABLE azimut.user_invitation (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES azimut.organization(id) ON DELETE RESTRICT,
  email       text NOT NULL CHECK (
                char_length(email) BETWEEN 3 AND 254
                AND email = lower(btrim(email))
                AND email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  role        text NOT NULL
                CHECK (role IN ('admin','designer','owner_rep','vendor','operator','auditor','marketing')),
  token_hash  text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at  timestamptz NOT NULL,
  accepted_at timestamptz
);
CREATE INDEX idx_user_invitation_org ON azimut.user_invitation(org_id);
-- Une seule invitation en attente par adresse et par organisation : en
-- inviter de nouveau remplace la précédente, dont le lien cesse de valoir.
CREATE UNIQUE INDEX user_invitation_pending ON azimut.user_invitation(org_id, email)
  WHERE accepted_at IS NULL;

-- L'administrateur lit les invitations de son organisation ; il ne les écrit
-- et ne les retire que par `create_invitation` et `revoke_invitation`.
-- L'empreinte du jeton ne se lit pas.
ALTER TABLE azimut.user_invitation ENABLE ROW LEVEL SECURITY;
ALTER TABLE azimut.user_invitation FORCE ROW LEVEL SECURITY;
CREATE POLICY user_invitation_org_policy ON azimut.user_invitation FOR ALL TO authenticated
  USING (org_id IN (SELECT azimut.user_org_ids()))
  WITH CHECK (org_id IN (SELECT azimut.user_org_ids()));
CREATE POLICY role_read ON azimut.user_invitation AS RESTRICTIVE FOR SELECT TO authenticated
  USING (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin'])));
CREATE POLICY role_insert ON azimut.user_invitation AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin'])));
CREATE POLICY role_update ON azimut.user_invitation AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin'])))
  WITH CHECK (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin'])));
CREATE POLICY role_delete ON azimut.user_invitation AS RESTRICTIVE FOR DELETE TO authenticated
  USING (org_id IN (SELECT azimut.user_org_ids_with_role(ARRAY['admin'])));
REVOKE ALL ON azimut.user_invitation FROM authenticated;
GRANT SELECT (id, org_id, email, role, expires_at, accepted_at) ON azimut.user_invitation TO authenticated;

CREATE TRIGGER guard_input BEFORE INSERT OR UPDATE ON azimut.user_invitation
  FOR EACH ROW EXECUTE FUNCTION azimut.guard_input();
CREATE TRIGGER rate_write AFTER INSERT OR UPDATE OR DELETE ON azimut.user_invitation
  FOR EACH STATEMENT EXECUTE FUNCTION azimut.rate_write();
-- Une invitation compte comme un changement de membre (0084).
CREATE TRIGGER rate_membership AFTER INSERT ON azimut.user_invitation
  FOR EACH ROW EXECUTE FUNCTION azimut.rate_membership();

-- ── 4. Le journal (A12.3, 0083) ───────────────────────────────────────────
--
-- Mêmes règles qu'en 0083 : les valeurs sont nommées, aucune adresse, aucun
-- jeton ni empreinte n'y entre. L'entrée d'un membre par invitation est
-- journalisée par `invitation.accepted`, qui nomme le compte et le rôle ;
-- l'insertion d'un rattachement ne l'est pas en elle-même, pour la raison de
-- QA5 (`decoupage-authentification.md`) : les décors d'essai en posent sans
-- identité, et une ligne de journal ne se retire plus.

CREATE FUNCTION azimut.audit_membership_lifecycle() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.deactivated_at IS DISTINCT FROM OLD.deactivated_at THEN
    PERFORM azimut.write_audit(NEW.org_id,
      CASE WHEN NEW.deactivated_at IS NULL THEN 'membership.reactivated' ELSE 'membership.deactivated' END,
      'membership', NEW.id,
      jsonb_build_object('user_id', OLD.user_id, 'deactivated_at', OLD.deactivated_at),
      jsonb_build_object('user_id', NEW.user_id, 'deactivated_at', NEW.deactivated_at));
  END IF;
  RETURN NULL;
END;
$$;

CREATE FUNCTION azimut.audit_invitation() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM azimut.write_audit(NEW.org_id, 'invitation.created', 'user_invitation', NEW.id, NULL,
      jsonb_build_object('role', NEW.role, 'expires_at', NEW.expires_at));
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.accepted_at IS NULL THEN
      PERFORM azimut.write_audit(OLD.org_id, 'invitation.revoked', 'user_invitation', OLD.id,
        jsonb_build_object('role', OLD.role), NULL);
    END IF;
  ELSIF NEW.accepted_at IS NOT NULL AND OLD.accepted_at IS NULL THEN
    PERFORM azimut.write_audit(NEW.org_id, 'invitation.accepted', 'user_invitation', NEW.id, NULL,
      jsonb_build_object('role', NEW.role, 'user_id', azimut.current_user_id()));
  END IF;
  RETURN NULL;
END;
$$;

GRANT CREATE ON SCHEMA azimut TO azimut_audit;
ALTER FUNCTION azimut.audit_membership_lifecycle() OWNER TO azimut_audit;
ALTER FUNCTION azimut.audit_invitation() OWNER TO azimut_audit;
REVOKE CREATE ON SCHEMA azimut FROM azimut_audit;
REVOKE ALL ON FUNCTION azimut.audit_membership_lifecycle() FROM PUBLIC;
REVOKE ALL ON FUNCTION azimut.audit_invitation() FROM PUBLIC;

CREATE TRIGGER audit_lifecycle AFTER UPDATE OF deactivated_at ON azimut.membership
  FOR EACH ROW EXECUTE FUNCTION azimut.audit_membership_lifecycle();
CREATE TRIGGER audit_event AFTER INSERT OR UPDATE OF accepted_at OR DELETE ON azimut.user_invitation
  FOR EACH ROW EXECUTE FUNCTION azimut.audit_invitation();
