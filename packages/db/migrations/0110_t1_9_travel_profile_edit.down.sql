-- Retour de 0110 : la cascade vers le jalonnement, le code modifiable.

ALTER TABLE azimut.wayfinding_sequence
  DROP CONSTRAINT wayfinding_sequence_profile_id_fkey,
  ADD CONSTRAINT wayfinding_sequence_profile_id_fkey FOREIGN KEY (org_id, profile_id)
    REFERENCES azimut.travel_profile(org_id, id) ON DELETE CASCADE;
-- La marque de 0076 : son retour ne défait que les clés qui la portent.
COMMENT ON CONSTRAINT wayfinding_sequence_profile_id_fkey ON azimut.wayfinding_sequence IS
  'A6.1 (0076) : clé composite par organisation';
DROP TRIGGER travel_profile_key_fixed ON azimut.travel_profile;
DROP FUNCTION azimut.travel_profile_key_fixed();
