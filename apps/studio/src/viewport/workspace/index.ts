/**
 * T-0.13, lot 3 — la famille « zone de travail » de F6, rangée sous
 * `viewport/` comme le veut F15. Ce dossier n'exporte que ces six composants
 * et leurs types ; l'essai `f6-liste-fermee` le tient comme `components/ui`.
 */
export { WorkView } from './WorkView.js';
export type { WorkViewProps } from './WorkView.js';
export { SelectionFrame } from './SelectionFrame.js';
export type { SelectionFrameProps } from './SelectionFrame.js';
export { TransformHandles } from './TransformHandles.js';
export type { TransformHandlesProps } from './TransformHandles.js';
export { Guides } from './Guides.js';
export type { Guide, GuidesProps } from './Guides.js';
export { Rulers } from './Rulers.js';
export type { RulersProps } from './Rulers.js';
export { Minimap } from './Minimap.js';
export type { MinimapProps } from './Minimap.js';
export { HANDLE_IDS } from './geometry.js';
export type { Bounds, HandleId, ViewFrame } from './geometry.js';
