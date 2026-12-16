/**
 * Les icônes de la coquille, reprises de la maquette « logiciel autonome v2 ».
 *
 * F9.2 : un jeu unique, tracé sur une grille de 16 pixels, la taille de base.
 * Chaque coordonnée est un multiple du demi-pixel : avec un trait de 1 px,
 * centré, le tracé tombe sur la grille du pixel. Des traits sans couleur
 * propre : le trait prend
 * `currentColor`, l'icône suit donc le texte qu'elle accompagne et ne porte
 * jamais de valeur (A2.4, M7.10 de la partie M). Aucune icône n'est un caractère : une icône
 * en caractère change avec la police, celle-ci non.
 */
export const ICON_PATHS = {
  members: [
    'M3.5 5.5A2.5 2.5 0 1 0 8.5 5.5A2.5 2.5 0 1 0 3.5 5.5',
    'M1.5 13.5A4.5 4.5 0 0 1 10.5 13.5',
    'M10.5 3.5A2 2 0 1 1 10.5 7.5',
    'M11.5 9.5A3.5 3.5 0 0 1 14.5 13.5',
  ],
  home: ['M2 7L8 2L14 7', 'M3.5 6V13.5H12.5V6', 'M6.5 13.5V9.5H9.5V13.5'],
  layers: ['M8 2L1.5 5.5L8 8.5L14.5 5.5Z', 'M1.5 8.5L8 11.5L14.5 8.5', 'M1.5 11L8 14.5L14.5 11'],
  signpost: ['M8 1.5V14.5', 'M3.5 3.5H10.5L12.5 5.5L10.5 7.5H3.5Z', 'M12.5 8.5H5.5L3.5 10.5L5.5 12.5H12.5Z'],
  route: [
    'M5.5 12.5H11A2.5 2.5 0 0 0 11 8H5A2.5 2.5 0 0 1 5 3.5H10.5',
    'M2.5 12.5A1.5 1.5 0 1 0 5.5 12.5A1.5 1.5 0 1 0 2.5 12.5',
    'M10.5 3.5A1.5 1.5 0 1 0 13.5 3.5A1.5 1.5 0 1 0 10.5 3.5',
  ],
  sign: [
    'M3 2.5H13A1 1 0 0 1 14 3.5V8.5A1 1 0 0 1 13 9.5H3A1 1 0 0 1 2 8.5V3.5A1 1 0 0 1 3 2.5Z',
    'M8 9.5V14',
    'M5.5 14H10.5',
    'M4.5 6H10',
    'M8.5 4.5L10.5 6L8.5 7.5',
  ],
  pen: [
    'M8 12.5L12.5 8L14.5 10L10 14.5Z',
    'M12 8.5L11 3.5L1.5 1.5L3.5 11L8.5 12Z',
    'M1.5 1.5L6.5 6.5',
    'M6 7.5A1.5 1.5 0 1 0 8.5 7.5A1.5 1.5 0 1 0 6 7.5',
  ],
  helmet: [
    'M1.5 12H14.5',
    'M3 12A5 5 0 0 1 13 12',
    'M6.5 7.5V4.5A1.5 1.5 0 0 1 9.5 4.5V7.5',
    'M2 12V13.5H14V12',
  ],
  wallet: [
    'M3.5 4H12.5A1.5 1.5 0 0 1 14 5.5V12A1.5 1.5 0 0 1 12.5 13.5H3.5A1.5 1.5 0 0 1 2 12V5.5A1.5 1.5 0 0 1 3.5 4Z',
    'M2 6.5H14',
    'M4.5 4V2.5H11.5V4',
  ],
  wrench: [
    'M10 2.5A3.5 3.5 0 0 0 7 7L2.5 11.5A1.5 1.5 0 0 0 4.5 13.5L9 9A3.5 3.5 0 0 0 13.5 6L11.5 8L9.5 7.5L9.5 5.5L11.5 3.5A3.5 3.5 0 0 0 10 2.5Z',
  ],
  store: [
    'M2.5 6L3.5 2.5H12.5L13.5 6',
    'M2.5 6H13.5A2 2 0 0 1 10 7A2 2 0 0 1 8 8A2 2 0 0 1 6 7A2 2 0 0 1 2.5 6Z',
    'M3.5 8V13.5H12.5V8',
    'M6.5 13.5V10H9.5V13.5',
  ],
  megaphone: ['M2 6.5V9.5H4L9.5 12.5V3.5L4 6.5Z', 'M11.5 6A2.5 2.5 0 0 1 11.5 10', 'M4 9.5L5 13.5H6.5L6 10'],
  kiosk: [
    'M5.5 1.5H10.5A1 1 0 0 1 11.5 2.5V11.5A1 1 0 0 1 10.5 12.5H5.5A1 1 0 0 1 4.5 11.5V2.5A1 1 0 0 1 5.5 1.5Z',
    'M6.5 10.5H9.5',
    'M8 12.5V14.5',
    'M5.5 14.5H10.5',
  ],
  file: ['M4 1.5H9.5L12.5 5V14.5H4Z', 'M9.5 1.5V5H12.5', 'M6 8.5H10.5', 'M6 11.5H9.5'],
  grid: [
    'M2.5 2.5H7.5V7.5H2.5Z',
    'M8.5 2.5H13.5V7.5H8.5Z',
    'M2.5 8.5H7.5V13.5H2.5Z',
    'M8.5 8.5H13.5V13.5H8.5Z',
  ],
  search: ['M2.5 7A4.5 4.5 0 1 0 11.5 7A4.5 4.5 0 1 0 2.5 7', 'M13.5 13.5L10.5 10.5'],
  chev: ['M6 4L10 8L6 12'],
  chevD: ['M4 6L8 10L12 6'],
  collapse: [
    'M3.5 2.5H12.5A1.5 1.5 0 0 1 14 4V12A1.5 1.5 0 0 1 12.5 13.5H3.5A1.5 1.5 0 0 1 2 12V4A1.5 1.5 0 0 1 3.5 2.5Z',
    'M6 2.5V13.5',
    'M10.5 6.5L9.5 8L10.5 9.5',
  ],
  expand: [
    'M3.5 2.5H12.5A1.5 1.5 0 0 1 14 4V12A1.5 1.5 0 0 1 12.5 13.5H3.5A1.5 1.5 0 0 1 2 12V4A1.5 1.5 0 0 1 3.5 2.5Z',
    'M6 2.5V13.5',
    'M9.5 6.5L10.5 8L9.5 9.5',
  ],
} as const;

export type IconName = keyof typeof ICON_PATHS;

/** L'icône de chaque module, par son numéro de partie H. */
export const MODULE_ICONS: Readonly<Record<string, IconName>> = {
  '01': 'layers',
  '02': 'signpost',
  '03': 'route',
  '04': 'sign',
  '05': 'megaphone',
  '06': 'store',
  '07': 'helmet',
  '08': 'wrench',
  '09': 'wallet',
  '10': 'grid',
  '11': 'search',
  '12': 'pen',
  '13': 'kiosk',
  '14': 'file',
};
