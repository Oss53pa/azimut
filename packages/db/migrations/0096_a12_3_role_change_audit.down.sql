-- Retour de 0096. Les entrées déjà écrites restent : le journal est en
-- insertion seule (A12.3), seul le déclencheur s'en va.
DROP TRIGGER audit_membership_role ON azimut.membership;
DROP FUNCTION azimut.audit_membership_role();
