-- A12.3 et T-0.5 — « changement de rôle d'un membre » journalisé, en base.
--
-- « Acceptation : … Changement de rôle journalisé. » Jusqu'ici rien
-- n'écrivait `audit_log` à ce moment-là. Le journal est tenu par la base,
-- pas par une convention applicative : un déclencheur sur `membership`
-- écrit une entrée à chaque changement effectif du rôle.
--
-- Qui modifie un rôle : depuis 0075, `authenticated` n'a aucun droit
-- d'écriture sur `membership`. Un rattachement est un acte d'exploitation,
-- passé par un rôle qui contourne RLS ; le déclencheur s'exécute sous ce
-- même rôle et écrit donc sans politique nouvelle. `actor_id` porte
-- l'utilisateur courant s'il y en a un, nul sinon (la colonne l'admet) :
-- l'entrée ne prête pas le geste à quelqu'un qui ne l'a pas fait.
--
-- L'entrée ne porte que des identifiants et le rôle (A12.1) : ni nom
-- affiché, ni adresse.
--
-- Aucune colonne, aucune ligne existante : une fonction et un déclencheur.

-- `current_user_id()` interroge la plateforme quand la session ne nomme
-- personne ; un rôle d'exploitation qui n'a pas accès au schéma de la
-- plateforme y lève un refus de droit. Ce refus ne doit pas empêcher le
-- changement de rôle : l'entrée est alors écrite sans auteur, ce qui est
-- exact, personne n'étant identifié.
CREATE FUNCTION azimut.audit_membership_role()
RETURNS TRIGGER
LANGUAGE plpgsql AS $$
DECLARE
  actor uuid;
BEGIN
  BEGIN
    actor := azimut.current_user_id();
  EXCEPTION WHEN insufficient_privilege THEN
    actor := NULL;
  END;
  INSERT INTO azimut.audit_log (org_id, actor_id, action, entity, entity_id, before, after)
  VALUES (
    NEW.org_id,
    actor,
    'membership.role_changed',
    'membership',
    NEW.id,
    jsonb_build_object('user_id', OLD.user_id, 'role', OLD.role),
    jsonb_build_object('user_id', NEW.user_id, 'role', NEW.role)
  );
  RETURN NULL;
END;
$$;

CREATE TRIGGER audit_membership_role
  AFTER UPDATE OF role ON azimut.membership
  FOR EACH ROW
  WHEN (OLD.role IS DISTINCT FROM NEW.role)
  EXECUTE FUNCTION azimut.audit_membership_role();
