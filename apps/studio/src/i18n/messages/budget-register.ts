/**
 * Module 09 aux écrans de la maquette : coûts de référence et suivi
 * budgétaire.
 *
 * Fragment du catalogue. La table française porte le jeu de clés ;
 * la table anglaise est typée contre elle, une traduction manquante
 * ne compile pas.
 */
export const BUDGET_REGISTER_FR = {
  'shell.nav.item.budgetrefs': 'Coûts',
  'shell.nav.item.budgettrack': 'Suivi',

  'realisation.budgetrefs.summary': '{count} coût(s) de référence · {missing} typologie(s) citée(s) sans coût',
  'realisation.budgetrefs.filter.all': 'Tous',
  'realisation.budgetrefs.filter.priced': 'Chiffrés',
  'realisation.budgetrefs.filter.unpriced': 'À confirmer',
  'realisation.budgetrefs.shown': '{count} coût(s)',
  'realisation.budgetrefs.col.state': 'État',
  'realisation.budgetrefs.state.priced': 'chiffré',
  'realisation.budgetrefs.state.unpriced': 'à confirmer',
  'realisation.budgetrefs.inspector.empty': 'Choisissez un coût pour voir sa source.',
  'realisation.budgetrefs.inspector.subtitle': '{substrate} · {state}',
  'realisation.budgetrefs.section.reference': 'Référence',
  'realisation.budgetrefs.field.currency': 'Devise',
  'realisation.budgetrefs.field.cited': 'Cité par le carnet',

  'realisation.budgettrack.title': 'Suivi budgétaire',
  'realisation.budgettrack.summary': '{count} ligne(s) · {unpriced} sans estimation',
  'realisation.budgettrack.filter.all': 'Toutes',
  'realisation.budgettrack.shown': '{count} ligne(s)',
  'realisation.budgettrack.col.state': 'Avancement',
  'realisation.budgettrack.state.unpriced': 'non chiffrée',
  'realisation.budgettrack.state.estimated': 'estimée',
  'realisation.budgettrack.state.quoted': 'devis reçu',
  'realisation.budgettrack.state.realized': 'réalisée',
  'realisation.budgettrack.inspector.empty': 'Choisissez une ligne pour voir ses montants.',
  'realisation.budgettrack.inspector.subtitle': '{lot} · {state}',
  'realisation.budgettrack.section.amounts': 'Montants',
  'realisation.budgettrack.section.computed.note': "Calculé en unité mineure, dans une seule devise. Deux devises ne se comparent pas : l'écran le dit « sans objet ».",
  'realisation.budgettrack.field.consumed': 'Réalisé sur devis',
  'realisation.budgettrack.field.quotevsestimate': "Devis face à l'estimation",
} as const;

export const BUDGET_REGISTER_EN: Readonly<Record<keyof typeof BUDGET_REGISTER_FR, string>> = {
  'shell.nav.item.budgetrefs': 'Costs',
  'shell.nav.item.budgettrack': 'Tracking',

  'realisation.budgetrefs.summary': '{count} reference cost(s) · {missing} cited typology(ies) without cost',
  'realisation.budgetrefs.filter.all': 'All',
  'realisation.budgetrefs.filter.priced': 'Priced',
  'realisation.budgetrefs.filter.unpriced': 'To confirm',
  'realisation.budgetrefs.shown': '{count} cost(s)',
  'realisation.budgetrefs.col.state': 'State',
  'realisation.budgetrefs.state.priced': 'priced',
  'realisation.budgetrefs.state.unpriced': 'to confirm',
  'realisation.budgetrefs.inspector.empty': 'Choose a cost to see its source.',
  'realisation.budgetrefs.inspector.subtitle': '{substrate} · {state}',
  'realisation.budgetrefs.section.reference': 'Reference',
  'realisation.budgetrefs.field.currency': 'Currency',
  'realisation.budgetrefs.field.cited': 'Cited by the schedule',

  'realisation.budgettrack.title': 'Budget tracking',
  'realisation.budgettrack.summary': '{count} line(s) · {unpriced} without estimate',
  'realisation.budgettrack.filter.all': 'All',
  'realisation.budgettrack.shown': '{count} line(s)',
  'realisation.budgettrack.col.state': 'Progress',
  'realisation.budgettrack.state.unpriced': 'unpriced',
  'realisation.budgettrack.state.estimated': 'estimated',
  'realisation.budgettrack.state.quoted': 'quote received',
  'realisation.budgettrack.state.realized': 'realized',
  'realisation.budgettrack.inspector.empty': 'Choose a line to see its amounts.',
  'realisation.budgettrack.inspector.subtitle': '{lot} · {state}',
  'realisation.budgettrack.section.amounts': 'Amounts',
  'realisation.budgettrack.section.computed.note': 'Computed in minor units, in a single currency. Two currencies are not compared: the screen says "not applicable".',
  'realisation.budgettrack.field.consumed': 'Actual against quote',
  'realisation.budgettrack.field.quotevsestimate': 'Quote against estimate',
} as const;
