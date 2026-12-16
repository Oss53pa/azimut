import { type JSX } from 'react';
import { ICON_PATHS, type IconName } from './icon-paths.js';

export { MODULE_ICONS, type IconName } from './icon-paths.js';

/** F9.2 — la taille de base du jeu, celle de sa grille. */
export const ICON_SIZE_PX = 16;

type IconProps = {
  readonly name: IconName;
  /**
   * F9.2 : le texte de remplacement, qui décrit l'action et non la forme.
   * Il est porté par le `<title>` du dessin. Le contrôle qui contient
   * l'icône dit déjà la même action en texte : l'icône est donc retirée de
   * l'arbre d'accessibilité, pour que l'action ne soit pas annoncée deux fois.
   */
  readonly label: string;
};

/**
 * Une icône d'interface (F9) : tracé seul, épaisseur constante, sans aplat,
 * dans la couleur du texte qu'elle accompagne. Les tracés sont dans
 * `icon-paths.ts`, incorporés au code : rien ne se charge depuis le réseau.
 */
export function Icon({ name, label }: IconProps): JSX.Element {
  return (
    <svg
      width={ICON_SIZE_PX}
      height={ICON_SIZE_PX}
      viewBox={`0 0 ${ICON_SIZE_PX} ${ICON_SIZE_PX}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={{ flexShrink: 0, display: 'block' }}
    >
      <title>{label}</title>
      {ICON_PATHS[name].map(d => <path key={d} d={d} />)}
    </svg>
  );
}
