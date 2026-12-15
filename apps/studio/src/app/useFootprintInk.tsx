import { type JSX, useMemo, useState } from 'react';
import type { Point } from '@azimut/core-model';
import { useI18n } from '../i18n/useI18n.js';
import type { PointerKind } from '../editor/ink/pointer-kind.js';
import type { UiMessageKey } from '../i18n/messages.js';
import { InkWorkZone } from '../screens/InkWorkZone.js';
import {
  alternativeReading, currentReading, nextReading, strokeToFootprint,
} from '../state/footprint-ink.js';
import type { FootprintArbitration, FootprintShape } from '../state/footprint-ink.js';
import type { FootprintTool } from '../state/footprint-shortcuts.js';
import { footprintsOfLevel } from '../state/session-scope.js';
import { usePlanBackground } from './usePlanBackground.js';
import { strikeFootprints } from '../state/footprint-strike.js';
import { useSessionIdentity } from '../auth/identity.js';
import { useSketchInk } from './useSketchInk.js';
import { useStrictness } from '../editor/ink/use-strictness.js';
import type { TrancheSession } from './useTrancheSession.js';

/**
 * J1 (partie J) — le tracé au stylet dans l'atelier des empreintes (M3, partie M).
 *
 * Un trait achevé est lu ; la lecture retenue remplace le contour en cours,
 * que le panneau montre sommet par sommet et que `Entrée` ferme comme une
 * saisie au clavier. L'arbitrage se clôt à la fermeture ou à l'abandon du
 * contour : le trait d'origine disparaît alors, et seule la forme quantifiée
 * reste (J0).
 *
 * L'intensité du redressement est celle que l'utilisateur a retenue (J1.3),
 * intermédiaire par défaut.
 */
export type FootprintInk = {
  readonly zone: JSX.Element;
  /** Clôt l'arbitrage : le trait d'origine disparaît. */
  readonly settle: () => void;
};

const SHAPE_LABEL: Readonly<Record<FootprintShape['kind'], UiMessageKey>> = {
  rectangle: 'conception.ink.shape.rectangle',
  polygon: 'conception.ink.shape.polygon',
};

export function useFootprintInk(
  session: TrancheSession,
  levelId: string,
  tool: FootprintTool,
  vertices: readonly Point[],
  onVertices: (vertices: readonly Point[]) => void,
): FootprintInk {
  const identity = useSessionIdentity();
  const { t } = useI18n();
  const [arbitration, setArbitration] = useState<FootprintArbitration | null>(null);
  const [ghost, setGhost] = useState<readonly Point[] | null>(null);
  const [message, setMessage] = useState<{
    readonly key: UiMessageKey; readonly params?: Readonly<Record<string, string | number>>;
  } | null>(null);
  const setNotice = (key: UiMessageKey | null): void => { setMessage(key === null ? null : { key }); };
  const { background, notice: backgroundNotice } = usePlanBackground(session, levelId);
  // J1.3 — le niveau de redressement retenu par l'utilisateur.
  const straightening = useStrictness(`redressement-empreintes-${levelId}`);

  /** Un tracé lu comme une saisie d'empreinte : un trait, ou une esquisse promue. */
  function read(points: readonly Point[], pointer: PointerKind, pxPerMeter: number): void {
    const out = strokeToFootprint(points, {
      tool, pointer, pxPerMeter, strictness: straightening.level, footprints,
    });
    if (out.kind === 'strike') {
      setArbitration(null); setGhost(null);
      const struck = strikeFootprints(session.state.rows, out.footprintIds, {
        orgId: identity.orgId, timestamp: session.now(),
      });
      if (struck.kind === 'referenced') {
        setMessage({
          key: 'conception.ink.strike.referenced',
          params: { code: struck.unitCode === '' ? '—' : struck.unitCode, count: struck.dependents },
        });
        return;
      }
      if (struck.kind === 'refused') { setNotice('conception.ink.strike.refused'); return; }
      setNotice('conception.ink.strike.done');
      void session.write(struck.commands);
      return;
    }
    if (out.kind === 'not_tracing_tool') {
      setArbitration(null); setGhost(null); setNotice('conception.ink.not_tracing_tool');
      return;
    }
    if (out.kind === 'unrecognized') {
      setArbitration(null); setGhost(out.ghost); setNotice('conception.ink.unrecognized');
      return;
    }
    setArbitration(out.arbitration);
    setGhost(out.arbitration.ghost);
    setNotice(null);
    const shape = currentReading(out.arbitration);
    if (shape !== null) onVertices(shape.vertices);
  }

  // J3 — en mode esquisse, le trait va à la couche d'esquisse, sans lecture ;
  // une esquisse promue (J3.3) revient ici et se lit comme un trait.
  const sketch = useSketchInk(session, levelId, setNotice, read);

  const footprints = useMemo(
    () => footprintsOfLevel(session.state, levelId).map(f => ({ id: f.id, outline: f.geometry.vertices })),
    [session.state, levelId],
  );

  const reading = arbitration === null ? null : currentReading(arbitration);
  const alternative = arbitration === null ? null : alternativeReading(arbitration);
  const label = (shape: FootprintShape): string => t(SHAPE_LABEL[shape.kind]);

  const zone = (
    <InkWorkZone
      viewKey={`empreintes:${levelId}`}
      footprints={footprints}
      draft={vertices}
      ghost={ghost}
      background={background}
      notices={[
        ...(message === null ? [] : [t(message.key, message.params)]),
        ...(backgroundNotice === null ? [] : [t(backgroundNotice)]),
      ]}
      recognized={reading === null ? null : t('conception.ink.recognized', { shape: label(reading) })}
      alternative={alternative === null ? null : t('conception.ink.alternative', { shape: label(alternative) })}
      onAlternative={() => {
        if (arbitration === null) return;
        const next = nextReading(arbitration);
        setArbitration(next);
        const shape = currentReading(next);
        if (shape !== null) onVertices(shape.vertices);
      }}
      sketch={sketch.strokes}
      sketchSelected={sketch.selected}
      sketchToolbar={<>{straightening.control}{sketch.toolbar}</>}
      onTouchRefused={() => { setNotice('conception.ink.touch_refused'); }}
      onStroke={(points, pointer, pxPerMeter, detail) => {
        if (sketch.active) { sketch.onStroke(points, detail, pxPerMeter, pointer); return; }
        // J1.5 — la gomme du stylet n'efface que l'esquisse : une empreinte se
        // retire par une commande, jamais d'un frottement.
        if (detail.eraser) { setNotice('conception.ink.eraser_sketch_only'); return; }
        read(points, pointer, pxPerMeter);
      }}
    />
  );

  return {
    zone,
    settle: () => { setArbitration(null); setGhost(null); setNotice(null); },
  };
}
