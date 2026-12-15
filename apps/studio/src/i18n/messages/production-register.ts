/**
 * Module 07 aux écrans de la maquette : allotissement, planning de pose,
 * réserves.
 *
 * Fragment du catalogue. La table française porte le jeu de clés ;
 * la table anglaise est typée contre elle, une traduction manquante
 * ne compile pas.
 */
export const PRODUCTION_REGISTER_FR = {
  'shell.nav.item.worksitelots': 'Allotissement',
  'shell.nav.item.worksiteslots': 'Planning de pose',
  'shell.nav.item.worksitereserves': 'Réserves',

  'realisation.worksitelots.summary': '{lots} lot(s) · {supports} supports',
  'realisation.worksitelots.filter.all': 'Tous',
  'realisation.worksitelots.shown': '{count} lot(s)',
  'realisation.worksitelots.reserves.none': 'Aucune',
  'realisation.worksitelots.reserve.label': '{reserve} · {support}',
  'realisation.worksitelots.inspector.empty': 'Choisissez un lot pour voir ses réserves.',
  'realisation.worksitelots.inspector.subtitle': '{manufacturer} · {state}',
  'realisation.worksitelots.section.computed.note': "Un lot n'est prêt à être déclaré posé qu'une fois toutes ses réserves levées.",
  'realisation.worksitelots.field.ready': 'Prêt à déclarer posé',
  'realisation.worksitelots.note': 'Un support appartient à un seul lot. Le lot fixe le fabricant, jamais le contenu des faces.',

  'realisation.worksitereserves.summary': '{count} réserve(s) · {open} ouverte(s)',
  'realisation.worksitereserves.filter.all': 'Toutes',
  'realisation.worksitereserves.filter.open': 'Ouvertes',
  'realisation.worksitereserves.filter.lifted': 'Levées',
  'realisation.worksitereserves.shown': '{count} réserve(s)',
  'realisation.worksitereserves.inspector.empty': 'Choisissez une réserve pour voir son constat.',
  'realisation.worksitereserves.inspector.subtitle': '{support} · {state}',
  'realisation.worksitereserves.section.reserve': 'Réserve',

  'realisation.worksiteslots.summary': '{count} créneau(x) · {planned} supports planifiés · {unplanned} à planifier',
  'realisation.worksiteslots.filter.all': 'Tous',
  'realisation.worksiteslots.filter.planned': 'Planifiés',
  'realisation.worksiteslots.filter.unplanned': 'À planifier',
  'realisation.worksiteslots.shown': '{count} créneau(x)',
  'realisation.worksiteslots.col.slot': 'Intervention',
  'realisation.worksiteslots.state.planned': 'planifié',
  'realisation.worksiteslots.inspector.empty': 'Choisissez un créneau pour voir sa pose.',
  'realisation.worksiteslots.inspector.subtitle': '{zone} · {shift}',
  'realisation.worksiteslots.section.slot': 'Intervention',
  'realisation.worksiteslots.note': "Les conflits avec les fermetures et les cheminements d'évacuation ne sont pas encore contrôlés : le modèle ne porte pas de plage de fermeture.",
} as const;

export const PRODUCTION_REGISTER_EN: Readonly<Record<keyof typeof PRODUCTION_REGISTER_FR, string>> = {
  'shell.nav.item.worksitelots': 'Lots',
  'shell.nav.item.worksiteslots': 'Installation schedule',
  'shell.nav.item.worksitereserves': 'Reserves',

  'realisation.worksitelots.summary': '{lots} lot(s) · {supports} supports',
  'realisation.worksitelots.filter.all': 'All',
  'realisation.worksitelots.shown': '{count} lot(s)',
  'realisation.worksitelots.reserves.none': 'None',
  'realisation.worksitelots.reserve.label': '{reserve} · {support}',
  'realisation.worksitelots.inspector.empty': 'Choose a lot to see its reserves.',
  'realisation.worksitelots.inspector.subtitle': '{manufacturer} · {state}',
  'realisation.worksitelots.section.computed.note': 'A lot is ready to be declared installed only once all its reserves are lifted.',
  'realisation.worksitelots.field.ready': 'Ready to declare installed',
  'realisation.worksitelots.note': 'A support belongs to a single lot. The lot sets the manufacturer, never the face content.',

  'realisation.worksitereserves.summary': '{count} reserve(s) · {open} open',
  'realisation.worksitereserves.filter.all': 'All',
  'realisation.worksitereserves.filter.open': 'Open',
  'realisation.worksitereserves.filter.lifted': 'Lifted',
  'realisation.worksitereserves.shown': '{count} reserve(s)',
  'realisation.worksitereserves.inspector.empty': 'Choose a reserve to see its observation.',
  'realisation.worksitereserves.inspector.subtitle': '{support} · {state}',
  'realisation.worksitereserves.section.reserve': 'Reserve',

  'realisation.worksiteslots.summary': '{count} slot(s) · {planned} supports planned · {unplanned} to plan',
  'realisation.worksiteslots.filter.all': 'All',
  'realisation.worksiteslots.filter.planned': 'Planned',
  'realisation.worksiteslots.filter.unplanned': 'To plan',
  'realisation.worksiteslots.shown': '{count} slot(s)',
  'realisation.worksiteslots.col.slot': 'Job',
  'realisation.worksiteslots.state.planned': 'planned',
  'realisation.worksiteslots.inspector.empty': 'Choose a slot to see its installation.',
  'realisation.worksiteslots.inspector.subtitle': '{zone} · {shift}',
  'realisation.worksiteslots.section.slot': 'Intervention',
  'realisation.worksiteslots.note': 'Conflicts with closures and evacuation routes are not checked yet: the model carries no closure period.',
} as const;
