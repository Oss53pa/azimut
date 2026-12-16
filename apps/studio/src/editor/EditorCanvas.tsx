/**
 * E3 + E7 + E8 — Editor canvas.
 *
 * Assembles the full editor workspace:
 *   - Toolbar (left panel, tool selection)
 *   - Viewport (SVG canvas with pan/zoom)
 *   - FloorPlanScene (business objects)
 *   - ToolPreviewRenderer (active tool geometry)
 *   - SnapIndicator (visual snap feedback)
 *
 * State management:
 *   - Viewport state: useReducer (viewport-state.ts)
 *   - Tool state: useReducer via createToolReducer (tool-state.ts)
 *   - Snap integration: useToolGesture hook
 *
 * No external state management library (A3.3).
 * All coordinate conversions go through view-transform (E3.1).
 */

import {
  type JSX,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from 'react';
import type { ViewState, ViewportSize } from '@azimut/core-model';
import { lengthToMetres, viewTransformSvg } from '@azimut/core-model';
import { viewReducer, DEFAULT_VIEW } from './viewport-state.js';
import { createToolReducer, DEFAULT_TOOL_STATE } from './tool-state.js';
import type { ToolAction, ToolId, ToolState } from './tool-state.js';
import { Toolbar } from './Toolbar.js';
import { ToolPreviewRenderer } from './scene/ToolPreviewRenderer.js';
import { SnapIndicator } from './scene/SnapIndicator.js';
import { useToolGesture } from './use-tool-gesture.js';
import type { SceneObject } from './snap-integration.js';
import type { SnapResult } from './snap.js';
import type { ShapeCommandData } from './command-integration.js';
import { previewToData } from './command-integration.js';
import { useI18n } from '../i18n/useI18n.js';
import { useEditorInk } from './use-editor-ink.js';
import { useHandleDrag } from './use-handle-drag.js';
import { useCanvasZoom } from './use-canvas-zoom.js';
import { nudgeStep } from './resize.js';
import { SelectionOverlay } from './scene/SelectionOverlay.js';
import type { Bounds } from './shape-geometry.js';
import type { HandleId } from '../viewport/workspace/index.js';
import type { EditorInkNotice } from './use-editor-ink.js';

// ---------------------------------------------------------------------------
// Public API — exposed via onReady callback
// ---------------------------------------------------------------------------

export type EditorCanvasApi = {
  readonly zoomIn: () => void;
  readonly zoomOut: () => void;
  readonly zoomFit: () => void;
};

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

type EditorCanvasProps = {
  /** Scene content (FloorPlanScene, decoration layers, etc.). */
  readonly children: ReactNode;
  /** Scene objects for snap targets. */
  readonly sceneObjects?: readonly SceneObject[] | undefined;
  /** Initial view state. */
  readonly initialView?: ViewState | undefined;
  /** Tool to switch to (set by parent, e.g. from keyboard shortcut). */
  readonly requestedTool?: ToolId | undefined;
  /** Callback when view changes. */
  readonly onViewChange?: ((view: ViewState) => void) | undefined;
  /** Callback when tool state changes. */
  readonly onToolChange?: ((state: ToolState) => void) | undefined;
  /** Called once with the canvas API so the parent can trigger zoom etc. */
  readonly onReady?: ((api: EditorCanvasApi) => void) | undefined;
  /**
   * Called when a gesture completes, with the quantized shape data it
   * produced (E4.1). The gesture is then reset so the tool stays armed.
   */
  readonly onGestureCommit?: ((data: ShapeCommandData) => void) | undefined;
  /** Called as the pointer moves, with the snapped position (E8). */
  readonly onPointerSnap?: ((snap: SnapResult) => void) | undefined;
  /** Accessibility label for the SVG viewport. */
  readonly ariaLabel?: string | undefined;
  /** J1 — what a stylus stroke produced, to be announced (E6.3). */
  readonly onInkNotice?: ((notice: EditorInkNotice) => void) | undefined;
  /** T-0.13 — le rectangle de la sélection, en mètres ; `null` sans sélection. */
  readonly selectionBounds?: Bounds | null | undefined;
  /** T-0.13 — l'étirement par une poignée, en mètres ; absent, pas de poignées. */
  readonly onResize?: ((handle: HandleId, dx_m: number, dy_m: number) => void) | undefined;
};

// ---------------------------------------------------------------------------
// Layout styles (inline, no hardcoded colors — A2.4)
// ---------------------------------------------------------------------------

const EDITOR_STYLE: React.CSSProperties = {
  display: 'flex',
  width: '100%',
  height: '100%',
  overflow: 'hidden',
};

const CANVAS_STYLE: React.CSSProperties = {
  flex: 1,
  position: 'relative',
  overflow: 'hidden',
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function EditorCanvas({
  children,
  sceneObjects = [],
  initialView,
  requestedTool,
  onViewChange,
  onToolChange,
  onReady,
  onGestureCommit,
  onPointerSnap,
  ariaLabel,
  onInkNotice,
  selectionBounds = null,
  onResize,
}: EditorCanvasProps): JSX.Element {
  const { t } = useI18n();
  const svgLabel = ariaLabel ?? t('conception.editor.canvas.default');
  // ---- View state ----
  const [view, dispatchView] = useReducer(viewReducer, initialView ?? DEFAULT_VIEW);
  const viewRef = useRef(view);
  viewRef.current = view;

  useEffect(() => { onViewChange?.(view); }, [view, onViewChange]);

  // ---- Tool state ----
  const toolReducer = useMemo(() => createToolReducer(), []);
  const [toolState, dispatchToolRaw] = useReducer(toolReducer, DEFAULT_TOOL_STATE);

  const dispatchTool = useCallback((action: ToolAction) => {
    dispatchToolRaw(action);
  }, []);

  useEffect(() => { onToolChange?.(toolState); }, [toolState, onToolChange]);

  // Respond to tool switch requested by parent (e.g. keyboard shortcut via E16)
  useEffect(() => {
    if (requestedTool !== undefined && requestedTool !== toolState.currentTool) {
      dispatchToolRaw({ type: 'set_tool', tool: requestedTool });
    }
  }, [requestedTool, toolState.currentTool]);

  // ---- Scene objects ref (stable access for zoom fit) ----
  const sceneObjectsRef = useRef(sceneObjects);
  sceneObjectsRef.current = sceneObjects;

  // ---- Viewport measurement ----
  const svgRef = useRef<SVGSVGElement>(null);
  const getViewport = useCallback((): ViewportSize => {
    const el = svgRef.current;
    if (el === null) return { width_px: 800, height_px: 600 };
    return { width_px: el.clientWidth, height_px: el.clientHeight };
  }, []);

  // ---- Zoom API (exposed via onReady) ----
  const { zoomIn, zoomOut, zoomFit } = useCanvasZoom(getViewport, dispatchView, sceneObjectsRef);

  useEffect(() => {
    onReady?.({ zoomIn, zoomOut, zoomFit });
  }, [onReady, zoomIn, zoomOut, zoomFit]);

  // ---- Pan state ----
  const spaceHeld = useRef(false);
  const panOrigin = useRef<{ x: number; y: number } | null>(null);
  const isPanMode = toolState.currentTool === 'hand' || spaceHeld.current;

  // ---- Tool gesture hook (snap integration) ----
  const viewport = getViewport();
  const { onPointerDown: toolPointerDown, onPointerMove: toolPointerMove,
    onPointerUp: toolPointerUp, snapResult } = useToolGesture({
    view,
    viewport,
    sceneObjects,
    toolState,
    dispatchTool,
    isPanMode,
  });

  // ---- Re-frame when the parent supplies a new initial view ----
  // The reducer only reads `initialView` once, so a level change has to
  // be applied explicitly or the viewport would keep the old framing.
  const framedRef = useRef(initialView);
  useEffect(() => {
    if (initialView === undefined || initialView === framedRef.current) return;
    framedRef.current = initialView;
    dispatchView({ type: 'set', view: initialView });
  }, [initialView]);

  // ---- Gesture commit (E5) ----
  // A finished gesture becomes document data exactly once, then the
  // tool returns to idle with the same tool still selected.
  const commitRef = useRef(onGestureCommit);
  commitRef.current = onGestureCommit;

  useEffect(() => {
    if (toolState.phase !== 'done') return;
    const data = previewToData(toolState.preview);
    if (data !== null) commitRef.current?.(data);
    dispatchToolRaw({ type: 'reset_gesture' });
  }, [toolState.phase, toolState.preview]);

  // ---- Stylus (J1): freehand ellipse with the Ellipse tool ----
  const ink = useEditorInk({
    tool: toolState.currentTool, view, viewport,
    onCommit: data => { commitRef.current?.(data); },
    onNotice: notice => { onInkNotice?.(notice); },
  });

  // ---- Poignées de transformation (T-0.13) ----
  const handleDrag = useHandleDrag({
    svgRef, view, viewport, bounds: selectionBounds,
    onResize: (handle, dx, dy) => { onResize?.(handle, dx, dy); },
  });
  const nudge = useCallback((handle: HandleId, dx: -1 | 0 | 1, dy: -1 | 0 | 1, large: boolean) => {
    const step = nudgeStep(large);
    onResize?.(handle, dx * step, dy * step);
  }, [onResize]);
  const guide = snapResult.target?.guide;

  // ---- Snap reporting (E8) ----
  useEffect(() => { onPointerSnap?.(snapResult); }, [snapResult, onPointerSnap]);

  // ---- Viewport pan/zoom handlers ----
  const handleWheel = useCallback((e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const rect = svgRef.current?.getBoundingClientRect();
    if (rect === undefined && rect !== null) return;
    if (rect === null) return;

    dispatchView({
      type: 'zoom',
      steps: e.deltaY < 0 ? 1 : -1,
      pivot: { x: e.clientX - rect.left, y: e.clientY - rect.top },
      viewport: getViewport(),
    });
  }, [getViewport]);

  const handlePointerDown = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    const wantPan = e.button === 1 || (e.button === 0 && isPanMode);
    if (wantPan) {
      e.preventDefault();
      (e.target as Element).setPointerCapture?.(e.pointerId);
      panOrigin.current = { x: e.clientX, y: e.clientY };
      return;
    }
    if (ink.down(e)) return;
    // Forward to tool gesture
    toolPointerDown(e);
  }, [isPanMode, toolPointerDown, ink]);

  const handlePointerMove = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    if (handleDrag.move(e)) return;
    if (panOrigin.current !== null) {
      e.preventDefault();
      const dx = e.clientX - panOrigin.current.x;
      const dy = e.clientY - panOrigin.current.y;
      panOrigin.current = { x: e.clientX, y: e.clientY };
      dispatchView({ type: 'pan', dx_px: dx, dy_px: dy });
      return;
    }
    if (ink.move(e)) return;
    toolPointerMove(e);
  }, [toolPointerMove, ink, handleDrag]);

  const handlePointerUp = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    if (handleDrag.up(e)) return;
    if (panOrigin.current !== null) {
      (e.target as Element).releasePointerCapture?.(e.pointerId);
      panOrigin.current = null;
      return;
    }
    if (ink.up(e)) return;
    toolPointerUp(e);
  }, [toolPointerUp, ink, handleDrag]);

  // ---- Keyboard: space for pan (gesture modifier, not a shortcut) ----
  // Zoom +/- is handled centrally by useShortcuts (E16).
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.key === ' ') {
        e.preventDefault();
        spaceHeld.current = true;
      }
    };

    const handleKeyUp = (e: KeyboardEvent): void => {
      if (e.key === ' ') spaceHeld.current = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // ---- Render ----
  const transform = viewTransformSvg(view, viewport);

  const cursor = isPanMode
    ? (panOrigin.current !== null ? 'grabbing' : 'grab')
    : 'crosshair';

  return (
    <div style={EDITOR_STYLE}>
      <Toolbar
        currentTool={toolState.currentTool}
        dispatchTool={dispatchTool}
      />
      <div style={CANVAS_STYLE}>
        <svg
          ref={svgRef}
          style={{
            width: '100%',
            height: '100%',
            display: 'block',
            cursor,
            background: 'var(--surface-page)',
          }}
          aria-label={svgLabel}
          // Un groupe, pas une image : les objets nommés (E6.3) et les
          // poignées qu'il contient doivent rester lisibles au lecteur d'écran.
          role="group"
          tabIndex={0}
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {/* Scene layer (meter-space) */}
          <g transform={transform}>
            {children}
            <ToolPreviewRenderer preview={toolState.preview} />
            {ink.live !== null && (
              <polyline data-testid="editor-ink-live" fill="none" stroke="var(--text-primary)"
                strokeWidth={lengthToMetres(1.5, view)} strokeLinecap="round" strokeLinejoin="round"
                points={ink.live.map(p => `${String(p.x_m)},${String(p.y_m)}`).join(' ')} />
            )}
          </g>
          {/* Overlay layer (pixel-space) */}
          <g data-layer="overlay">
            <SelectionOverlay
              view={view}
              viewport={viewport}
              bounds={handleDrag.preview ?? selectionBounds}
              resizable={onResize !== undefined}
              guides={guide === undefined ? [] : [{ id: 'alignement', ...guide }]}
              onGrab={handleDrag.grab}
              onNudge={nudge}
            />
            <SnapIndicator snapResult={snapResult} />
          </g>
        </svg>
      </div>
    </div>
  );
}

// Re-export for convenience
export { type SceneObject } from './snap-integration.js';
