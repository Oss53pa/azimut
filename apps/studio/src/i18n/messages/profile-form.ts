/** T-1.9 — la déclaration d'un profil de parcours, écran Profils (module 03). */
export const PROFILE_FORM_FR = {
  'conception.profiles.form.panel': 'Nouveau profil',
  'conception.profiles.form.key': 'Code',
  'conception.profiles.form.key.hint': 'Distingue le profil sur ce site, par exemple « accessible ».',
  'conception.profiles.form.name': 'Nom',
  'conception.profiles.form.accessible': 'Passages accessibles seulement',
  'conception.profiles.form.hours': 'Horaires d’ouverture respectés',
  'conception.profiles.form.excluded': 'Types de nœud évités',
  'conception.profiles.form.excluded.hint': 'Un passage qui part d’un nœud de ce type ou y arrive n’est pas emprunté.',
  'conception.profiles.form.submit': 'Déclarer le profil',
  'conception.profiles.form.done': 'Profil déclaré.',
  'conception.profiles.form.readonly': 'Aucune base n’est configurée : les profils se lisent, ils ne se déclarent pas.',
  'conception.profiles.form.weights': 'Les pondérations ne se saisissent pas : ni le cahier ni le moteur n’en fixent la forme.',
  'conception.profiles.declare': 'Déclarer un profil',
} as const;

export const PROFILE_FORM_EN: Readonly<Record<keyof typeof PROFILE_FORM_FR, string>> = {
  'conception.profiles.form.panel': 'New profile',
  'conception.profiles.form.key': 'Code',
  'conception.profiles.form.key.hint': 'Tells the profile apart on this site, for example “accessible”.',
  'conception.profiles.form.name': 'Name',
  'conception.profiles.form.accessible': 'Accessible passages only',
  'conception.profiles.form.hours': 'Opening hours honoured',
  'conception.profiles.form.excluded': 'Node types avoided',
  'conception.profiles.form.excluded.hint': 'A passage leaving or reaching a node of this type is not used.',
  'conception.profiles.form.submit': 'Declare the profile',
  'conception.profiles.form.done': 'Profile declared.',
  'conception.profiles.form.readonly': 'No database is configured: profiles can be read, not declared.',
  'conception.profiles.form.weights': 'Weights are not entered: neither the specification nor the engine fixes their shape.',
  'conception.profiles.declare': 'Declare a profile',
} as const;
