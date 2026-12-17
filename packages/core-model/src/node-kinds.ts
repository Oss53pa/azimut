import type { NodeKind } from './site.js';

/**
 * A5.3 : les onze types de nœud, liste fermée, dans l'ordre de la migration
 * (`node.kind`, 0004). Un profil de parcours exclut des natures prises dans
 * cette liste (0109).
 */
export const NODE_KINDS: readonly NodeKind[] = [
  'entrance', 'junction', 'landing', 'elevator', 'stair', 'escalator',
  'emergency_exit', 'restroom', 'security_post', 'information_point',
  'destination_access',
];

export function isNodeKind(value: string): value is NodeKind {
  return (NODE_KINDS as readonly string[]).includes(value);
}
