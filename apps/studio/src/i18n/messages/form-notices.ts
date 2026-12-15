/**
 * D2.2 — les refus de saisie sans code au catalogue (`FormNotice`).
 *
 * Typées contre `FormNoticeKey` : une clé déclarée par le modèle sans
 * traduction ici ne compile pas.
 */
import type { FormNoticeKey } from '@azimut/core-model';

export const FORM_NOTICES_FR: Readonly<Record<FormNoticeKey, string>> = {
  'form.currency.invalid': 'Devise requise, en trois lettres majuscules (par exemple XOF).',
  'form.closure.edges.required': 'Choisir au moins une arête à fermer.',
  'form.closure.edge.unknown': 'Une arête choisie n’existe pas sur ce site.',
  'form.closure.range.invalid': 'Bornes attendues au format AAAA-MM-JJTHH:MM:SS, la fin après le début.',
  'form.closure.reason.required': 'Indiquer le motif de la fermeture.',
  'form.face.support.unknown': 'Ce support n’existe pas sur le site.',
  'form.face.index.out_of_range': 'La typologie du support ne prévoit pas cette face.',
  'form.face.already_declared': 'Cette face est déjà déclarée sur le support.',
  'form.face.template.unknown': 'Ce gabarit n’est pas connu du site.',
  'form.face.lang.inactive': 'Cette langue n’est pas active sur le site.',
  'form.block.slot.none': 'Le gabarit de la face n’a pas d’emplacement libre de ce type.',
  'form.block.slot.taken': 'Cet emplacement du gabarit est déjà rempli.',
  'form.block.template.not_at_hand': 'Gabarit inconnu du poste : l’emplacement n’a pas pu être vérifié.',
  'form.free_text.empty': 'Saisir le texte dans au moins une langue de la face.',
  'form.free_text.lang.outside_face': 'Texte saisi dans une langue que la face ne porte pas.',
  'form.free_text.lang.missing': 'Une langue de la face reste sans texte.',
  'form.volume.base.required': 'Indiquer l’altitude de base du volume, en mètres.',
  'form.volume.material.required': 'Choisir la matière du volume, ou « Non précisée ».',
  'form.cell.same': 'Choisir deux empreintes différentes.',
  'form.cell.unknown': 'Cette empreinte n’est pas sur ce niveau.',
  'form.partition.thickness.required': 'Indiquer l’épaisseur de la cloison, en mètres, au-dessus de zéro.',
  'form.report.same_level': 'Choisir un niveau d’arrivée différent du niveau en cours.',
  'form.report.target_unknown': 'Ce niveau n’existe pas sur ce site.',
  'form.report.nothing': 'Ce niveau ne porte ni circulation ni noyau vertical à reporter.',
  'form.dimensions.required': 'Une dérogation de format demande une largeur et une hauteur, en millimètres entiers, au-dessus de zéro.',
  'form.dimensions.unchanged': 'Ces dimensions sont déjà celles du support : rien à enregistrer.',
  'form.cell.absorbed_referenced': 'L’empreinte {code} est citée par {count} autre(s) élément(s) (destination…) : déplacez-les ou retirez-les avant de la fusionner, ou conservez plutôt ses attributs.',
};

export const FORM_NOTICES_EN: Readonly<Record<FormNoticeKey, string>> = {
  'form.currency.invalid': 'Currency required, as three capital letters (for example XOF).',
  'form.closure.edges.required': 'Choose at least one edge to close.',
  'form.closure.edge.unknown': 'A chosen edge does not exist on this site.',
  'form.closure.range.invalid': 'Bounds expected as YYYY-MM-DDTHH:MM:SS, the end after the start.',
  'form.closure.reason.required': 'Give the reason for the closure.',
  'form.face.support.unknown': 'This support does not exist on the site.',
  'form.face.index.out_of_range': 'The support’s typology has no such face.',
  'form.face.already_declared': 'This face is already declared on the support.',
  'form.face.template.unknown': 'This template is not known to the site.',
  'form.face.lang.inactive': 'This language is not active on the site.',
  'form.block.slot.none': 'The face’s template has no free slot of this kind.',
  'form.block.slot.taken': 'This template slot is already filled.',
  'form.block.template.not_at_hand': 'Template unknown to this station: the slot could not be checked.',
  'form.free_text.empty': 'Enter the text in at least one of the face’s languages.',
  'form.free_text.lang.outside_face': 'Text entered in a language the face does not carry.',
  'form.free_text.lang.missing': 'One of the face’s languages has no text.',
  'form.volume.base.required': 'Enter the volume’s base elevation, in metres.',
  'form.volume.material.required': 'Choose the volume’s material, or “Unspecified”.',
  'form.cell.same': 'Choose two different footprints.',
  'form.cell.unknown': 'This footprint is not on this level.',
  'form.partition.thickness.required': 'Enter the partition’s thickness, in metres, above zero.',
  'form.report.same_level': 'Choose a target level other than the current one.',
  'form.report.target_unknown': 'This level does not exist on this site.',
  'form.report.nothing': 'This level has no circulation or vertical core to copy.',
  'form.dimensions.required': 'A format override needs a width and a height, in whole millimetres, above zero.',
  'form.dimensions.unchanged': 'These are already the support’s dimensions: nothing to save.',
  'form.cell.absorbed_referenced': 'Footprint {code} is referenced by {count} other item(s) (destination…): move or remove them before merging it, or keep its attributes instead.',
};
