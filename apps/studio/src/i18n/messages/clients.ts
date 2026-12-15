/**
 * Q5 — les clients de l'organisation : ses entités juridiques, listées et
 * créées sous la liste des sites.
 *
 * Fragment du catalogue. La table française porte le jeu de clés ;
 * la table anglaise est typée contre elle, une traduction manquante
 * ne compile pas.
 */
export const CLIENTS_FR = {
  'steering.clients.title': 'Clients',
  'steering.clients.intro': 'Les entités juridiques de l’organisation : la société qui possède ou exploite un site, et au nom de laquelle une facture s’émet.',
  'steering.clients.create.open': 'Nouveau client',
  'steering.clients.empty': 'Aucun client enregistré.',
  'steering.clients.loading': 'Chargement des clients…',
  'steering.clients.failed': 'Les clients n’ont pas pu être lus.',
  'steering.clients.col.name': 'Raison sociale',
  'steering.clients.create.title': 'Nouveau client',
  'steering.clients.create.name': 'Raison sociale',
  'steering.clients.create.country': 'Pays',
  'steering.clients.create.country.placeholder': 'Choisir un pays',
  'steering.clients.create.currency': 'Devise',
  'steering.clients.create.currency.hint': 'Trois lettres majuscules, par exemple XOF ou EUR. Pré-remplie quand le pays en propose une.',
  'steering.clients.create.registration': 'Numéro d’immatriculation',
  'steering.clients.create.tax': 'Numéro fiscal',
  'steering.clients.create.optional': 'Facultatif.',
  'steering.clients.create.address.note': 'L’adresse ne se saisit pas encore : sa forme n’est pas définie.',
  'steering.clients.create.cancel': 'Annuler',
  'steering.clients.create.submit': 'Créer le client',
  'steering.clients.create.submitting': 'Création…',
  'steering.clients.create.done': 'Client créé.',
} as const;

export const CLIENTS_EN: Readonly<Record<keyof typeof CLIENTS_FR, string>> = {
  'steering.clients.title': 'Clients',
  'steering.clients.intro': 'The organisation’s legal entities: the company that owns or operates a site, and in whose name an invoice is issued.',
  'steering.clients.create.open': 'New client',
  'steering.clients.empty': 'No client recorded.',
  'steering.clients.loading': 'Loading clients…',
  'steering.clients.failed': 'The clients could not be read.',
  'steering.clients.col.name': 'Legal name',
  'steering.clients.create.title': 'New client',
  'steering.clients.create.name': 'Legal name',
  'steering.clients.create.country': 'Country',
  'steering.clients.create.country.placeholder': 'Choose a country',
  'steering.clients.create.currency': 'Currency',
  'steering.clients.create.currency.hint': 'Three capital letters, for example XOF or EUR. Pre-filled when the country suggests one.',
  'steering.clients.create.registration': 'Registration number',
  'steering.clients.create.tax': 'Tax number',
  'steering.clients.create.optional': 'Optional.',
  'steering.clients.create.address.note': 'The address cannot be entered yet: its form is not defined.',
  'steering.clients.create.cancel': 'Cancel',
  'steering.clients.create.submit': 'Create client',
  'steering.clients.create.submitting': 'Creating…',
  'steering.clients.create.done': 'Client created.',
};
