/**
 * Gabarits d'écran — des assemblages, pas des composants de F6.
 *
 * F15 range « la composition des écrans » sous `app/` et réserve
 * `components/` à la bibliothèque fermée de F6. L'en-tête d'écran (F5), la
 * rangée d'indicateurs, la mise en page du registre et de son inspecteur, et
 * les six états d'écran de F7 assemblent des composants de la liste ; ils n'en
 * sont pas. Décision d'Oss53pa du 16 décembre 2026 (T-0.13).
 */
export { MetricRow, type Metric } from './MetricRow.js';
export { ScreenHeader, type ScreenAction } from './ScreenHeader.js';
export { ScreenStates, F7_STATES } from './ScreenStates.js';
export type { ScreenState, EmptyInvitation } from './ScreenStates.js';
export { RegisterLayout, Inspector, InspectorEmpty } from './Register.js';
export type { RegisterFilter, InspectorRow, InspectorSection } from './Register.js';
export { Note } from './Note.js';
export { PanelGrid } from './PanelGrid.js';
