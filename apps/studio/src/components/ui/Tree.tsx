import { type JSX, type KeyboardEvent, useRef } from 'react';
import { Icon } from '../Icon.js';
import { SPACE, TEXT } from './tokens.js';
import { controlBorder, f6, type F6StateProps } from './states.js';

/**
 * F6, famille « Structure » — arborescence (site, bâtiments, niveaux…).
 *
 * Le motif ARIA `tree` : un seul arrêt de tabulation, le nœud sélectionné ;
 * haut et bas parcourent les nœuds visibles, droite ouvre, gauche ferme,
 * Entrée sélectionne. La sélection est un fond (theme.css), le focus un
 * contour : les deux ne se confondent pas (F6.1).
 */
export type TreeNode = {
  readonly id: string;
  readonly label: string;
  readonly children?: readonly TreeNode[] | undefined;
};

export type TreeProps = F6StateProps & {
  readonly label: string;
  readonly nodes: readonly TreeNode[];
  readonly expanded: ReadonlySet<string>;
  readonly selected: string | null;
  readonly onToggle: (id: string) => void;
  readonly onSelect: (id: string) => void;
};

type Visible = { readonly node: TreeNode; readonly depth: number };

function visibleNodes(nodes: readonly TreeNode[], expanded: ReadonlySet<string>, depth = 0): Visible[] {
  return nodes.flatMap(node => [
    { node, depth },
    ...(expanded.has(node.id) && node.children !== undefined ? visibleNodes(node.children, expanded, depth + 1) : []),
  ]);
}

export function Tree({
  label, nodes, expanded, selected, onToggle, onSelect, disabled = false, error, loading = false,
}: TreeProps): JSX.Element {
  const root = useRef<HTMLUListElement>(null);
  const visible = visibleNodes(nodes, expanded);
  const inert = disabled || loading;
  const focusTarget = selected ?? visible[0]?.node.id ?? null;

  function focus(id: string): void {
    root.current?.querySelector<HTMLElement>(`[data-node="${id}"]`)?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>, id: string): void {
    if (inert) return;
    const index = visible.findIndex(v => v.node.id === id);
    const current = visible[index]?.node;
    if (current === undefined) return;
    const parent = current.children !== undefined && current.children.length > 0;
    const go = (target: Visible | undefined): void => {
      if (target !== undefined) focus(target.node.id);
    };
    switch (event.key) {
      case 'ArrowDown': go(visible[index + 1]); break;
      case 'ArrowUp': go(visible[index - 1]); break;
      case 'ArrowRight': if (parent && !expanded.has(id)) onToggle(id); break;
      case 'ArrowLeft': if (parent && expanded.has(id)) onToggle(id); break;
      case 'Enter': case ' ': onSelect(id); break;
      default: return;
    }
    event.preventDefault();
  }

  return (
    <div style={{ minWidth: 0, opacity: disabled ? 0.55 : 1 }}>
      <ul
        ref={root}
        role="tree"
        aria-label={label}
        aria-busy={loading ? true : undefined}
        aria-invalid={error !== undefined ? true : undefined}
        style={{
          listStyle: 'none', margin: 0, padding: SPACE.xs, borderRadius: 4,
          border: error !== undefined || loading ? controlBorder(error !== undefined, loading) : '1px solid transparent',
        }}
      >
        {visible.map(({ node, depth }) => {
          const parent = node.children !== undefined && node.children.length > 0;
          const open = expanded.has(node.id);
          const isSelected = node.id === selected;
          return (
            <li
              key={node.id}
              {...f6('tree', loading)}
              data-node={node.id}
              role="treeitem"
              aria-level={depth + 1}
              aria-expanded={parent ? open : undefined}
              aria-selected={isSelected}
              aria-disabled={inert ? true : undefined}
              tabIndex={node.id === focusTarget ? 0 : -1}
              onKeyDown={e => { e.stopPropagation(); onKeyDown(e, node.id); }}
              onClick={inert ? undefined : () => { onSelect(node.id); if (parent) onToggle(node.id); }}
              style={{
                display: 'flex', alignItems: 'center', gap: SPACE.xs,
                padding: `2px ${String(SPACE.sm)}px 2px ${String(SPACE.sm + depth * SPACE.lg)}px`,
                borderRadius: 4, fontSize: TEXT.small,
                // Sélectionné : le fond de theme.css ([aria-selected]) ; sinon celui de l'état.
                background: isSelected ? undefined : 'var(--f6-fill, transparent)',
                color: 'var(--text-primary)',
                cursor: disabled ? 'default' : loading ? 'progress' : 'pointer',
              }}
            >
              {parent
                ? <Icon name={open ? 'chevD' : 'chev'} label={node.label} />
                : <span style={{ width: SPACE.lg, flexShrink: 0 }} />}
              <span>{node.label}</span>
            </li>
          );
        })}
      </ul>
      {error !== undefined && (
        <p role="alert" style={{ margin: `${String(SPACE.xs)}px 0 0`, fontSize: TEXT.micro, color: 'var(--state-blocking)' }}>{error}</p>
      )}
    </div>
  );
}
