-- Retour de 0109 : les contraintes de saisie d'un profil de parcours.

ALTER TABLE azimut.travel_profile DROP CONSTRAINT travel_profile_excluded_edge_kinds_values;
ALTER TABLE azimut.travel_profile DROP CONSTRAINT travel_profile_name_input;
ALTER TABLE azimut.travel_profile DROP CONSTRAINT travel_profile_key_input;
DROP FUNCTION azimut.node_kinds_valid(jsonb);
