-- T-0.16 — la charte désigne le fichier de ses polices. Décision d'Oss53pa
-- du 16 décembre 2026 (A2.2, point 2) : le cahier nomme les polices de la
-- charte (`charter_typeface` : famille, graisse, A5.8) et le registre des
-- fichiers (`font_asset`, G5.2) sans les relier. Le lien est une clé, non une
-- correspondance par nom, qu'une faute de frappe romprait sans erreur.
--
-- La colonne est facultative : une police de charte enregistrée avant ce lien
-- n'en a pas, et la remplir serait transformer des données existantes (A2.2,
-- point 7). Une police de charte sans fichier n'est pas incorporable.
-- Une police référencée par une charte ne se supprime pas.
--
-- Additive : une colonne et deux contraintes, aucune ligne touchée.

ALTER TABLE azimut.font_asset ADD CONSTRAINT font_asset_org_id_id_key UNIQUE (org_id, id);

ALTER TABLE azimut.charter_typeface ADD COLUMN font_asset_id uuid;
ALTER TABLE azimut.charter_typeface
  ADD CONSTRAINT charter_typeface_font_asset_id_fkey FOREIGN KEY (org_id, font_asset_id)
    REFERENCES azimut.font_asset(org_id, id) ON DELETE RESTRICT;
COMMENT ON CONSTRAINT charter_typeface_font_asset_id_fkey ON azimut.charter_typeface IS 'A6.1 : clé composite par organisation';
CREATE INDEX idx_charter_typeface_font_asset ON azimut.charter_typeface(font_asset_id);
