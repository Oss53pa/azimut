import { F6_CATALOGUE, type F6Key } from './f6.js';

/**
 * F6.1 — « Chaque composant expose ses états : repos, survol, focus, actif,
 * désactivé, en erreur, en chargement. »
 *
 * Désactivé, en erreur et en chargement sont des données : chaque composant
 * les reçoit par les trois propriétés ci-dessous, les mêmes partout.
 *
 * Survol, actif et focus sont des gestes : ils tiennent aux pseudo-classes du
 * navigateur, que `states.css` traduit. Un style en ligne l'emporte sur toute
 * feuille ; les teintes qui changent au survol et à l'appui passent donc par
 * trois variables d'état, que la feuille pose et que le style en ligne lit,
 * avec la teinte de repos en repli :
 *
 *   --f6-line    la bordure d'un contrôle ;
 *   --f6-fill    le fond d'un contrôle neutre ;
 *   --f6-strong  le fond d'un contrôle principal.
 *
 * La galerie force ces trois états par `data-f6-forced`, posé sur le seul
 * premier élément manipulable de la cellule, pour les montrer et les comparer
 * sans geste.
 */
export type F6StateProps = {
  readonly disabled?: boolean | undefined;
  /** L'anomalie, en toutes lettres : la couleur ne fait que la répéter (F8). */
  readonly error?: string | undefined;
  /** En chargement : la valeur n'est pas encore là, le composant ne se manipule pas. */
  readonly loading?: boolean | undefined;
};

export type F6Attributes = {
  readonly 'data-f6': F6Key;
  readonly 'data-f6-interactive'?: '';
  readonly 'aria-busy'?: true;
};

const INTERACTIVE: ReadonlySet<string> = new Set(
  F6_CATALOGUE.filter(entry => entry.interactive).map(entry => entry.key),
);

/**
 * Les attributs qui rattachent un élément à son entrée de F6 et à la feuille
 * d'états. `container` marque l'enveloppe d'un composant dont seules les
 * parties se manipulent (les lignes d'un tableau, les outils d'une barre) :
 * elle ne change pas d'aspect au survol.
 */
export function f6(key: F6Key, loading = false, container = false): F6Attributes {
  return {
    'data-f6': key,
    ...(INTERACTIVE.has(key) && !container ? { 'data-f6-interactive': '' as const } : {}),
    ...(loading ? { 'aria-busy': true as const } : {}),
  };
}

/** La bordure d'un contrôle : l'erreur prime, le chargement se dit par le tracé, non par la teinte. */
export function controlBorder(invalid: boolean, loading: boolean): string {
  const tone = invalid ? 'var(--state-blocking)' : 'var(--f6-line, var(--border-interactive))';
  return `1px ${loading ? 'dashed' : 'solid'} ${tone}`;
}
