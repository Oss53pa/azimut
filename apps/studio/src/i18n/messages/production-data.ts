/**
 * Modules 05 à 09 lus depuis la base (famille C) : états de lecture communs,
 * et ce que le dépôt de référence sert à la place.
 *
 * Fragment du catalogue. La table française porte le jeu de clés ;
 * la table anglaise est typée contre elle, une traduction manquante
 * ne compile pas.
 */
export const PRODUCTION_DATA_FR = {
  'exploitation.registry.loading': 'Lecture des données du module en cours.',
  'exploitation.registry.failed': 'Les données du module sont illisibles : rien ne s’affiche plutôt qu’un module supposé vide.',
  'exploitation.registry.failed.hint': 'Vérifier la connexion à la base, puis rouvrir le site.',
  'exploitation.demo.reference.hint': 'Dépôt de référence : les valeurs affichées sont synthétiques, les contrôles qui s’y appliquent sont réels. Sur une base, l’écran lit les tables du module.',

  'exploitation.ads.nospec': 'Aucune fiche technique n’est générée : la conformité des visuels n’est pas contrôlée.',
  'exploitation.ads.nospec.hint': 'La fiche se génère depuis l’emplacement (H4.2) et ne se saisit pas ; aucun générateur n’existe encore.',
  'exploitation.adcreatives.control.unchecked': 'Non contrôlé',
  'exploitation.adcreatives.col.origin': 'Origine',
  'exploitation.adcreatives.origin.stored': 'Enregistré',
  'exploitation.adcreatives.origin.received': 'En réception',

  'exploitation.tenant.regulation.none': 'Aucune version du règlement n’était en vigueur à ce dépôt : le dossier ne s’instruit contre rien.',
  'exploitation.tenant.regulation.none.hint': 'Une version du règlement s’applique aux dossiers déposés à partir de sa date d’effet.',
  'exploitation.tenant.regulation.version': 'Version en vigueur depuis le {date}',
  'exploitation.tenant.destination.missing': 'Destination introuvable',
} as const;

export const PRODUCTION_DATA_EN: Readonly<Record<keyof typeof PRODUCTION_DATA_FR, string>> = {
  'exploitation.registry.loading': 'Reading the module’s data.',
  'exploitation.registry.failed': 'The module’s data cannot be read: nothing is shown rather than a module assumed empty.',
  'exploitation.registry.failed.hint': 'Check the database connection, then reopen the site.',
  'exploitation.demo.reference.hint': 'Reference repository: the values shown are synthetic, the checks applied to them are real. Against a database, the screen reads the module’s tables.',

  'exploitation.ads.nospec': 'No technical sheet is generated: creatives are not checked for compliance.',
  'exploitation.ads.nospec.hint': 'The sheet is generated from the placement (H4.2), never entered; no generator exists yet.',
  'exploitation.adcreatives.control.unchecked': 'Not checked',
  'exploitation.adcreatives.col.origin': 'Origin',
  'exploitation.adcreatives.origin.stored': 'Stored',
  'exploitation.adcreatives.origin.received': 'In intake',

  'exploitation.tenant.regulation.none': 'No version of the regulation was in force at this submission: the dossier is instructed against nothing.',
  'exploitation.tenant.regulation.none.hint': 'A version of the regulation applies to dossiers submitted from its effective date.',
  'exploitation.tenant.regulation.version': 'Version in force since {date}',
  'exploitation.tenant.destination.missing': 'Destination not found',
};
