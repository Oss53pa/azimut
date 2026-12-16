import type { UiMessageKey } from '../../i18n/index.js';

/**
 * Une charte d'exemple, fictive, pour le sélecteur de rôle de charte de la
 * galerie. F2.5 : les couleurs d'une charte viennent des données, jamais des
 * jetons ; celles-ci sont des données d'essai, assemblées comme telles (A2.4
 * interdit une couleur écrite dans le code de l'interface, non une donnée
 * d'exemple). Aucune charte réelle (CLAUDE.md).
 */
const hx = (rgb: string): string => `#${rgb}`;

export const SAMPLE_CHARTER_ROLES: readonly {
  readonly key: string;
  readonly labelKey: UiMessageKey;
  readonly swatch: string;
  readonly reference: string;
}[] = [
  { key: 'background', labelKey: 'shell.gallery.sample.role.background', swatch: hx('F4F1EA'), reference: 'ESSAI-01' },
  { key: 'text', labelKey: 'shell.gallery.sample.role.text', swatch: hx('22303C'), reference: 'ESSAI-02' },
  { key: 'signal', labelKey: 'shell.gallery.sample.role.signal', swatch: hx('2F6B5E'), reference: 'ESSAI-03' },
];
