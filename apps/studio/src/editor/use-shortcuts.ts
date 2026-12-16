/**
 * E16 — Central keyboard shortcut dispatcher.
 *
 * "Single declaration table. Never scattered across components."
 *
 * This hook listens for keyboard events and dispatches to the
 * appropriate subsystem based on DEFAULT_SHORTCUTS table matching.
 * All keyboard handling converges here — individual hooks
 * (use-undo-redo, use-clipboard) provide action callbacks,
 * and this hook calls them when matched.
 *
 * Tool shortcuts, edit commands, view commands, and selection
 * commands are all handled from one place.
 */

import { useEffect, useCallback } from 'react';
import { matchShortcut, DEFAULT_SHORTCUTS } from './shortcuts.js';
import type { ToolId } from './tool-state.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ShortcutHandlers = {
  // Edit
  readonly onUndo?: (() => void) | undefined;
  readonly onRedo?: (() => void) | undefined;
  readonly onDelete?: (() => void) | undefined;
  readonly onCopy?: (() => void) | undefined;
  readonly onPaste?: (() => void) | undefined;
  readonly onCut?: (() => void) | undefined;
  /**
   * E6.2 — déplacement de la sélection : une direction du repère métier
   * (`dy` positif vers le nord, le haut de l'écran) et le grand pas.
   */
  readonly onNudge?: ((dx: -1 | 0 | 1, dy: -1 | 0 | 1, large: boolean) => void) | undefined;

  // Selection
  readonly onSelectAll?: (() => void) | undefined;
  readonly onDeselect?: (() => void) | undefined;
  readonly onNavigateNext?: (() => void) | undefined;
  readonly onNavigatePrev?: (() => void) | undefined;

  // View
  readonly onZoomIn?: (() => void) | undefined;
  readonly onZoomOut?: (() => void) | undefined;
  readonly onZoomFit?: (() => void) | undefined;

  // Tools
  readonly onToolSwitch?: ((toolId: ToolId) => void) | undefined;

  // Help
  readonly onShowHelp?: (() => void) | undefined;
};

// ---------------------------------------------------------------------------
// Tool action → ToolId mapping
// ---------------------------------------------------------------------------

/**
 * Map shortcut action names to ToolId values.
 * Domain tools (E7.2) like node placement are not yet
 * wired as ToolIds — they will be added when the tool
 * state machine is extended for domain-specific tools.
 */
/** E6.2 — les actions de déplacement et leur direction. */
const NUDGE_ACTION_MAP: Readonly<Record<string, readonly [-1 | 0 | 1, -1 | 0 | 1, boolean]>> = {
  nudge_left: [-1, 0, false], nudge_left_large: [-1, 0, true],
  nudge_right: [1, 0, false], nudge_right_large: [1, 0, true],
  nudge_up: [0, 1, false], nudge_up_large: [0, 1, true],
  nudge_down: [0, -1, false], nudge_down_large: [0, -1, true],
};

const TOOL_ACTION_MAP: Readonly<Record<string, ToolId>> = {
  tool_select: 'select',
  tool_hand: 'hand',
  tool_rect: 'rectangle',
  tool_ellipse: 'ellipse',
  tool_poly: 'regular_polygon',
  tool_line: 'polyline',
  tool_pen: 'bezier',
  tool_text: 'text',
  tool_measure: 'measure',
};

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

/**
 * Central keyboard shortcut hook.
 *
 * Attaches a single keydown listener, matches against the shortcut
 * table, and dispatches to the provided handlers.
 *
 * Skips events when the target is an INPUT or TEXTAREA.
 */
export function useShortcuts(handlers: ShortcutHandlers): void {
  const dispatch = useCallback((action: string): boolean => {
    switch (action) {
      // Edit
      case 'undo':     handlers.onUndo?.();     return true;
      case 'redo':     handlers.onRedo?.();     return true;
      case 'delete':   handlers.onDelete?.();   return true;
      case 'copy':     handlers.onCopy?.();     return true;
      case 'paste':    handlers.onPaste?.();    return true;
      case 'cut':      handlers.onCut?.();      return true;

      // Selection
      case 'select_all':  handlers.onSelectAll?.();     return true;
      case 'deselect':    handlers.onDeselect?.();      return true;
      case 'nav_next':    handlers.onNavigateNext?.();  return true;
      case 'nav_prev':    handlers.onNavigatePrev?.();  return true;

      // View
      case 'zoom_in':   handlers.onZoomIn?.();   return true;
      case 'zoom_out':  handlers.onZoomOut?.();  return true;
      case 'zoom_fit':  handlers.onZoomFit?.();  return true;

      // Help
      case 'show_help': handlers.onShowHelp?.();  return true;

      default: {
        const nudge = NUDGE_ACTION_MAP[action];
        if (nudge !== undefined) {
          handlers.onNudge?.(nudge[0], nudge[1], nudge[2]);
          return true;
        }
        // Tool switch
        const toolId = TOOL_ACTION_MAP[action];
        if (toolId !== undefined) {
          handlers.onToolSwitch?.(toolId);
          return true;
        }
        return false;
      }
    }
  }, [handlers]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      // Skip text inputs
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      // Un élément qui a déjà traité la touche la garde : une poignée
      // étirée aux flèches ne déplace pas en plus toute la sélection.
      if (e.defaultPrevented) return;

      const action = matchShortcut(e, DEFAULT_SHORTCUTS);
      if (action === null) return;

      const handled = dispatch(action);
      if (handled) {
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dispatch]);
}
