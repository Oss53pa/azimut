/**
 * Module 03 aux écrans de la maquette : profils de déplacement.
 *
 * Fragment du catalogue. La table française porte le jeu de clés ;
 * la table anglaise est typée contre elle, une traduction manquante
 * ne compile pas.
 */
export const FLOWS_REGISTER_FR = {
  'shell.nav.item.hypotheses': 'Hypothèses',
  'shell.nav.item.profiles': 'Profils',

  'conception.profiles.title': 'Profils de parcours',
  'conception.profiles.summary': '{count} profil(s) · {site}',
  'conception.profiles.filter.all': 'Tous les profils',
  'conception.profiles.filter.accessible': 'Accessibles',
  'conception.profiles.shown': '{count} profil(s)',
  'conception.profiles.empty': 'Aucun profil ne correspond au filtre.',
  'conception.profiles.col.key': 'Code',
  'conception.profiles.col.name': 'Profil',
  'conception.profiles.col.constraints': 'Contraintes',
  'conception.profiles.col.routes': 'Itinéraires calculés',
  'conception.profiles.col.unsolved': 'Sans solution',
  'conception.profiles.col.detour': 'Allongement moyen',
  'conception.profiles.constraint.none': 'Aucune',
  'conception.profiles.constraint.accessible': 'Passages accessibles seulement',
  'conception.profiles.constraint.without': 'Sans {kind}',
  'conception.profiles.constraint.hours': 'Horaires respectés',
  'conception.profiles.inspector.empty': 'Choisissez un profil pour voir ses contraintes.',
  'conception.profiles.inspector.reference': '{name} · profil de référence',
  'conception.profiles.section.constraints': 'Contraintes',
  'conception.profiles.field.accessible': 'Accessibilité exigée',
  'conception.profiles.field.hours': 'Horaires respectés',
  'conception.profiles.field.excluded': 'Exclu',
  'conception.profiles.field.solved': 'Itinéraires calculés',
  'conception.profiles.section.computed.note': "Un itinéraire relie une entrée à une destination. L'allongement se mesure face au premier profil, sur les itinéraires que les deux résolvent.",
  'conception.profiles.note': "Le modèle ne porte ni vitesse ni pente maximale par profil : aucun temps de parcours n'est affiché. Une vitesse de marche serait une valeur normative, qui viendrait d'un paquet de règles.",
} as const;

export const FLOWS_REGISTER_EN: Readonly<Record<keyof typeof FLOWS_REGISTER_FR, string>> = {
  'shell.nav.item.hypotheses': 'Hypotheses',
  'shell.nav.item.profiles': 'Profiles',

  'conception.profiles.title': 'Travel profiles',
  'conception.profiles.summary': '{count} profile(s) · {site}',
  'conception.profiles.filter.all': 'All profiles',
  'conception.profiles.filter.accessible': 'Accessible',
  'conception.profiles.shown': '{count} profile(s)',
  'conception.profiles.empty': 'No profile matches the filter.',
  'conception.profiles.col.key': 'Code',
  'conception.profiles.col.name': 'Profile',
  'conception.profiles.col.constraints': 'Constraints',
  'conception.profiles.col.routes': 'Computed routes',
  'conception.profiles.col.unsolved': 'No solution',
  'conception.profiles.col.detour': 'Mean detour',
  'conception.profiles.constraint.none': 'None',
  'conception.profiles.constraint.accessible': 'Accessible passages only',
  'conception.profiles.constraint.without': 'No {kind}',
  'conception.profiles.constraint.hours': 'Opening hours honoured',
  'conception.profiles.inspector.empty': 'Choose a profile to see its constraints.',
  'conception.profiles.inspector.reference': '{name} · reference profile',
  'conception.profiles.section.constraints': 'Constraints',
  'conception.profiles.field.accessible': 'Accessibility required',
  'conception.profiles.field.hours': 'Opening hours honoured',
  'conception.profiles.field.excluded': 'Excluded',
  'conception.profiles.field.solved': 'Computed routes',
  'conception.profiles.section.computed.note': 'A route links an entrance to a destination. The detour is measured against the first profile, on the routes both resolve.',
  'conception.profiles.note': 'The model carries no speed or maximum slope per profile: no travel time is shown. A walking speed would be a normative value, to come from a rules pack.',
} as const;
