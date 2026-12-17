-- Retour de 0110 : la cascade vers le jalonnement, le code modifiable.

ALTER TABLE azimut.wayfinding_sequence
  DROP CONSTRAINT wayfinding_sequence_profile_id_fkey,
  ADD CONSTRAINT wayfinding_sequence_profile_id_fkey FOREIGN KEY (org_id, profile_id)
    REFERENCES azimut.travel_profile(org_id, id) ON DELETE CASCADE;
DROP TRIGGER travel_profile_key_fixed ON azimut.travel_profile;
DROP FUNCTION azimut.travel_profile_key_fixed();
