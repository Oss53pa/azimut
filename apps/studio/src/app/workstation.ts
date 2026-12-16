/**
 * F12 — le matériel cible de l'application de conception.
 *
 * La largeur minimale découle de F5.1 (la zone de travail ne descend jamais
 * sous 60 % de la largeur disponible, avec 524 pixels de panneaux fixes).
 * Ce n'est pas une valeur normative : c'est une constante du produit, gardée
 * ici et nulle part ailleurs.
 */
export const MIN_DESIGN_WIDTH_PX = 1366;

/** Vrai quand la fenêtre est trop étroite pour l'application de conception. */
export function isTooNarrow(widthPx: number): boolean {
  return widthPx < MIN_DESIGN_WIDTH_PX;
}
