/**
 * D12.1 / H2 — module 02, le tableau des messages.
 *
 * Fragment du catalogue. La table française porte le jeu de clés ;
 * la table anglaise est typée contre elle.
 */
export const WAYFINDING_FR = {
  'conception.schedule.eyebrow': 'Module 02 · H2.5',
  'conception.schedule.title': 'Tableau des messages',
  'conception.schedule.subtitle': 'Message schedule',
  'conception.schedule.noprofile': "Le site ne déclare aucun profil de déplacement : aucun point de décision ne peut être calculé, donc aucune ligne.",

  'conception.schedule.metric.version': 'Version',
  'conception.schedule.metric.state': 'État',
  'conception.schedule.metric.hash': 'Empreinte des entrées',
  'conception.schedule.metric.lines': 'Lignes',
  'conception.schedule.metric.stale': 'Périmées',
  'conception.schedule.metric.supports': 'Supports',

  'conception.schedule.action.csv': 'Export tableur',
  'conception.schedule.action.document': 'Export document',

  'conception.schedule.trial.message': "Implantation d'essai : {count} support(s) posés sur les points de décision calculés.",
  'conception.schedule.trial.hint': "Le site ne porte aucun support implanté. Rien n'est écrit : dès qu'une implantation existera, elle prendra la place de celle-ci.",
  'conception.schedule.stale.message': '{count} ligne(s) périmée(s). Le moteur de composition ne consommera que les lignes à jour.',

  'conception.schedule.filter.typology': 'Typologie',
  'conception.schedule.filter.level': "Niveau d'information",
  'conception.schedule.filter.level.all': 'Tous',
  'conception.schedule.filter.staleonly': 'Périmées seulement',
  'conception.schedule.filter.shown': '{shown} ligne(s) sur {total}',

  'conception.schedule.panel.lines': 'Lignes du tableau',
  'conception.schedule.panel.lines.note': 'une ligne par bloc résolu',
  'conception.schedule.panel.generation': 'Génération et contrôles',
  'conception.schedule.panel.generation.empty': 'Aucune anomalie de génération.',
  'conception.schedule.panel.continuity': 'Continuité du message',
  'conception.schedule.panel.continuity.empty': 'Aucune rupture de continuité détectée.',
  'conception.schedule.panel.naming': 'Collisions de nommage',
  'conception.schedule.panel.naming.empty': "Aucune collision de nom d'orientation.",
  'conception.schedule.panel.rules': 'Règles déclarées du site',

  'conception.schedule.rules.maxdestinations': 'Destinations max par face',
  'conception.schedule.rules.unchecked': 'Non contrôlé',
  'conception.schedule.rules.checked': 'Contrôlé',
  'conception.schedule.rules.note': "Une règle absente vaut « non contrôlée ». Aucun seuil n'est inventé à la place.",

  'conception.schedule.levels.title': "Niveaux d'information par typologie",
  'conception.schedule.levels.note': 'H2.3 · déclaré, jamais déduit',
  'conception.schedule.levels.help': "Aucune colonne du modèle ne porte encore ce rattachement : la déclaration vaut pour la session. Une typologie non déclarée produit WAYFIND.NO_INFORMATION_LEVEL, elle ne reçoit pas un niveau par défaut.",
  'conception.schedule.level.1': '1 Identification',
  'conception.schedule.level.2': '2 Orientation',
  'conception.schedule.level.3': '3 Direction',
  'conception.schedule.level.4': '4 Confirmation',

  'conception.schedule.col.line': 'Ligne',
  'conception.schedule.col.position': 'Support · face · bloc',
  'conception.schedule.col.fr': 'Contenu FR',
  'conception.schedule.col.en': 'Contenu EN',
  'conception.schedule.col.pictogram': 'Picto',
  'conception.schedule.col.direction': 'Dir.',
  'conception.schedule.col.level': 'Niv.',
  'conception.schedule.col.decisionpoint': 'Point de décision',
  'conception.schedule.col.state': 'État',
  'conception.schedule.state.stale': 'périmée',
  'conception.schedule.state.current': 'à jour',
  'conception.schedule.table.empty': 'Aucune ligne ne correspond au filtre.',

  'conception.schedule.note': "Le tableau s'intercale entre le graphe et la composition : c'est lui que la maîtrise d'ouvrage valide, et c'est lui que le moteur de composition consomme. Aucun contenu de face n'est saisi ici.",
} as const;

export const WAYFINDING_EN: Readonly<Record<keyof typeof WAYFINDING_FR, string>> = {
  'conception.schedule.eyebrow': 'Module 02 · H2.5',
  'conception.schedule.title': 'Message schedule',
  'conception.schedule.subtitle': 'Tableau des messages',
  'conception.schedule.noprofile': 'The site declares no travel profile: no decision point can be computed, so no line either.',

  'conception.schedule.metric.version': 'Version',
  'conception.schedule.metric.state': 'State',
  'conception.schedule.metric.hash': 'Inputs fingerprint',
  'conception.schedule.metric.lines': 'Lines',
  'conception.schedule.metric.stale': 'Stale',
  'conception.schedule.metric.supports': 'Supports',

  'conception.schedule.action.csv': 'Spreadsheet export',
  'conception.schedule.action.document': 'Document export',

  'conception.schedule.trial.message': 'Trial placement: {count} support(s) set on the computed decision points.',
  'conception.schedule.trial.hint': 'The site carries no placed support. Nothing is written: a real placement replaces this one as soon as it exists.',
  'conception.schedule.stale.message': '{count} stale line(s). The composition engine consumes current lines only.',

  'conception.schedule.filter.typology': 'Typology',
  'conception.schedule.filter.level': 'Information level',
  'conception.schedule.filter.level.all': 'All',
  'conception.schedule.filter.staleonly': 'Stale only',
  'conception.schedule.filter.shown': '{shown} line(s) of {total}',

  'conception.schedule.panel.lines': 'Schedule lines',
  'conception.schedule.panel.lines.note': 'one line per resolved block',
  'conception.schedule.panel.generation': 'Generation and checks',
  'conception.schedule.panel.generation.empty': 'No generation anomaly.',
  'conception.schedule.panel.continuity': 'Message continuity',
  'conception.schedule.panel.continuity.empty': 'No continuity break detected.',
  'conception.schedule.panel.naming': 'Naming collisions',
  'conception.schedule.panel.naming.empty': 'No orientation-name collision.',
  'conception.schedule.panel.rules': 'Declared site rules',

  'conception.schedule.rules.maxdestinations': 'Max destinations per face',
  'conception.schedule.rules.unchecked': 'Not checked',
  'conception.schedule.rules.checked': 'Checked',
  'conception.schedule.rules.note': 'A missing rule means "not checked". No threshold is invented in its place.',

  'conception.schedule.levels.title': 'Information levels per typology',
  'conception.schedule.levels.note': 'H2.3 · declared, never inferred',
  'conception.schedule.levels.help': 'No model column carries this attachment yet: the declaration holds for the session. An undeclared typology raises WAYFIND.NO_INFORMATION_LEVEL rather than receiving a default level.',
  'conception.schedule.level.1': '1 Identification',
  'conception.schedule.level.2': '2 Orientation',
  'conception.schedule.level.3': '3 Direction',
  'conception.schedule.level.4': '4 Confirmation',

  'conception.schedule.col.line': 'Line',
  'conception.schedule.col.position': 'Support · face · block',
  'conception.schedule.col.fr': 'Content FR',
  'conception.schedule.col.en': 'Content EN',
  'conception.schedule.col.pictogram': 'Picto',
  'conception.schedule.col.direction': 'Dir.',
  'conception.schedule.col.level': 'Lvl',
  'conception.schedule.col.decisionpoint': 'Decision point',
  'conception.schedule.col.state': 'State',
  'conception.schedule.state.stale': 'stale',
  'conception.schedule.state.current': 'current',
  'conception.schedule.table.empty': 'No line matches the filter.',

  'conception.schedule.note': 'The schedule sits between the graph and composition: the client validates it, and the composition engine consumes it. No face content is entered here.',
};
