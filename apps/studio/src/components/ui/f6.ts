/**
 * F6 — la liste fermée des composants, et les sept états de F6.1.
 *
 * « Liste fermée. Tout composant nouveau relève de la procédure d'arrêt et de
 * demande. » Cette table est la liste, recopiée de F6 famille par famille ;
 * l'essai `f6-liste-fermee` refuse tout composant de `components/ui` qui n'y
 * figure pas, et toute entrée qui désigne un composant absent.
 *
 * `component` nomme l'export qui réalise l'entrée, `null` tant qu'il reste à
 * construire (T-0.13). La famille « zone de travail » s'exporte de
 * `viewport/workspace` (F15), toutes les autres de `components/ui`. `interactive` dit si l'entrée se manipule : seules
 * celles-là changent d'aspect au survol, à l'appui et au focus ; les autres
 * exposent ces trois états à l'identique du repos, ce que la galerie montre.
 */
export const F6_STATES = ['rest', 'hover', 'focus', 'active', 'disabled', 'error', 'loading'] as const;
export type F6State = (typeof F6_STATES)[number];

export const F6_FAMILIES = ['input', 'structure', 'feedback', 'action', 'overlay', 'workspace'] as const;
export type F6Family = (typeof F6_FAMILIES)[number];

export type F6Entry = {
  readonly key: string;
  readonly family: F6Family;
  readonly component: string | null;
  readonly interactive: boolean;
};

export const F6_CATALOGUE = [
  // Saisie
  { key: 'text-field', family: 'input', component: 'TextField', interactive: true },
  { key: 'numeric-field', family: 'input', component: 'NumericField', interactive: true },
  { key: 'angle-field', family: 'input', component: 'AngleField', interactive: true },
  { key: 'select', family: 'input', component: 'SelectField', interactive: true },
  { key: 'charter-role-select', family: 'input', component: 'CharterRoleSelect', interactive: true },
  { key: 'switch', family: 'input', component: 'Toggle', interactive: true },
  { key: 'checkbox', family: 'input', component: 'MultiChoice', interactive: true },
  { key: 'radio-group', family: 'input', component: 'RadioGroup', interactive: true },
  { key: 'search-field', family: 'input', component: 'SearchField', interactive: true },
  // Structure
  { key: 'panel', family: 'structure', component: 'Panel', interactive: false },
  { key: 'collapsible-section', family: 'structure', component: 'CollapsibleSection', interactive: true },
  { key: 'tree', family: 'structure', component: 'Tree', interactive: true },
  { key: 'data-table', family: 'structure', component: 'DataTable', interactive: true },
  { key: 'tabs', family: 'structure', component: 'Tabs', interactive: true },
  { key: 'separator', family: 'structure', component: 'Separator', interactive: false },
  { key: 'toolbar', family: 'structure', component: 'Toolbar', interactive: true },
  { key: 'status-bar', family: 'structure', component: 'StatusBar', interactive: false },
  // Retour
  { key: 'status-chip', family: 'feedback', component: 'Tag', interactive: false },
  { key: 'anomaly-row', family: 'feedback', component: 'AnomalyRow', interactive: true },
  { key: 'banner', family: 'feedback', component: 'StateBanner', interactive: false },
  { key: 'tooltip', family: 'feedback', component: 'Tooltip', interactive: false },
  { key: 'progress', family: 'feedback', component: 'Progress', interactive: false },
  { key: 'sync-indicator', family: 'feedback', component: 'SyncIndicator', interactive: false },
  // Action — les trois rangs sont trois entrées de F6, un seul export.
  { key: 'button-primary', family: 'action', component: 'Button', interactive: true },
  { key: 'button-secondary', family: 'action', component: 'Button', interactive: true },
  { key: 'button-quiet', family: 'action', component: 'Button', interactive: true },
  { key: 'icon-button', family: 'action', component: 'IconButton', interactive: true },
  { key: 'menu', family: 'action', component: 'Menu', interactive: true },
  { key: 'context-menu', family: 'action', component: 'ContextMenu', interactive: true },
  // Superposition
  { key: 'dialog', family: 'overlay', component: 'Dialog', interactive: false },
  { key: 'side-sheet', family: 'overlay', component: 'SideSheet', interactive: false },
  { key: 'file-picker', family: 'overlay', component: 'FilePicker', interactive: true },
  // Zone de travail
  { key: 'view', family: 'workspace', component: 'WorkView', interactive: true },
  { key: 'selection-frame', family: 'workspace', component: 'SelectionFrame', interactive: false },
  { key: 'transform-handles', family: 'workspace', component: 'TransformHandles', interactive: true },
  { key: 'guides', family: 'workspace', component: 'Guides', interactive: false },
  { key: 'rulers', family: 'workspace', component: 'Rulers', interactive: false },
  { key: 'minimap', family: 'workspace', component: 'Minimap', interactive: true },
] as const satisfies readonly F6Entry[];

export type F6Key = (typeof F6_CATALOGUE)[number]['key'];

/**
 * Ce que `components/ui` peut exporter d'autre qu'un composant de la liste :
 * l'enveloppe commune des champs, qui n'est pas un composant à part entière
 * mais la moitié de chaque champ de saisie (libellé, unité, erreur, aide).
 */
export const F6_INTERNAL_EXPORTS = ['FieldShell'] as const;
