-- T-1.9 : modifier et retirer un profil de parcours, tenu en base.
--
-- L'écran Profils modifie et retire des profils. Deux règles protègent ce que
-- d'autres données disent d'un profil, quel que soit le chemin d'écriture :
--
-- 1. Le code (`key`) ne change pas après la création. Les demandes d'épreuve
--    et les archives de livraison citent un profil par son code
--    (`issue_proof`, `profile_key`) ; le changer les rendrait orphelines.
--    Refus `EDIT.COMMAND_SHAPE_INVALID` (E5.1), détail
--    `travel_profile.key immutable`.
-- 2. Un profil qui porte un jalonnement ne se retire pas. Jusqu'ici, retirer
--    un profil effaçait en cascade ses `wayfinding_sequence` (N2.2), qui sont
--    une saisie et non un cache. La clé étrangère passe en RESTRICT. Les
--    caches `route_cache` et `decision_point` restent en cascade : A5.5 dit
--    qu'ils « peuvent être vidés sans perte ».
--
-- Aucune ligne existante n'est touchée (A2.2, point 7). La clé étrangère
-- recréée porte sur des lignes qui la satisfont déjà.

CREATE FUNCTION azimut.travel_profile_key_fixed() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.key IS DISTINCT FROM OLD.key THEN
    RAISE EXCEPTION 'EDIT.COMMAND_SHAPE_INVALID'
      USING ERRCODE = '22023', DETAIL = 'travel_profile.key immutable';
  END IF;
  RETURN NEW;
END
$$;

CREATE TRIGGER travel_profile_key_fixed BEFORE UPDATE OF key ON azimut.travel_profile
  FOR EACH ROW EXECUTE FUNCTION azimut.travel_profile_key_fixed();

ALTER TABLE azimut.wayfinding_sequence
  DROP CONSTRAINT wayfinding_sequence_profile_id_fkey,
  ADD CONSTRAINT wayfinding_sequence_profile_id_fkey FOREIGN KEY (org_id, profile_id)
    REFERENCES azimut.travel_profile(org_id, id) ON DELETE RESTRICT;
-- La marque de 0076 : son retour ne défait que les clés qui la portent.
COMMENT ON CONSTRAINT wayfinding_sequence_profile_id_fkey ON azimut.wayfinding_sequence IS
  'A6.1 (0076) : clé composite par organisation';
