import { type JSX, useMemo, useState } from 'react';
import { useSiteData } from '../context/useSiteData.js';
import {
  calibratedLevelIds, siteOrigin, guardSiteOrigin, firstCalibration,
} from '@azimut/core-model';
import { useI18n } from '../i18n/useI18n.js';
import {
  computeCalibration,
  DEFAULT_PLAUSIBLE_RESOLUTION,
  MIN_POINT_SEPARATION_PX,
  type PlanPoint,
} from '../domain/plan-calibration.js';
import {
  Panel,
  StateBanner,
  DataTable,
  SPACE,
  TEXT,
  LABEL_STYLE,
  BUTTON_STYLE,
} from '../components/ui/index.js';
import { PanelGrid, Note } from '../app/templates/index.js';
import { ScreenHeader, MetricRow, type Metric } from '../app/templates/index.js';
import { FindingList } from './message-schedule/FindingList.js';
import { CalibrationSurface, SURFACE_HEIGHT, SURFACE_WIDTH } from './calibration/CalibrationSurface.js';
import { Field } from './calibration/Field.js';
import { FIELD_STYLE } from './calibration/field-style.js';
import { MeasuredCalibrationPanel } from './calibration/MeasuredCalibrationPanel.js';
import {
  LEVEL_COLUMNS, type LevelCalibrationState,
} from './calibration/LevelCalibrationTable.js';

/**
 * Tranche M · écran M2 — calage du fond de plan.
 *
 * Trois étapes, dans l'ordre : le fond, l'échelle, l'orientation. Le tracé des
 * empreintes reste inaccessible tant que l'orientation n'est pas saisie — un
 * fond non orienté produit des empreintes fausses que rien ne signalerait.
 */
export function PlanCalibrationView(): JSX.Element {
  const site = useSiteData();
  const { t } = useI18n();

  const levels = useMemo(
    () => [...site.levels].sort((a, b) => a.ordinal - b.ordinal),
    [site],
  );
  /**
   * N1.4 — état de calage enregistré, niveau par niveau. Lu depuis le site,
   * pas depuis la mesure en cours : rien n'écrit encore de calage, et un
   * écran qui présenterait la mesure comme un calage mentirait.
   */
  const levelStates = useMemo<readonly LevelCalibrationState[]>(() => {
    const calibrated = calibratedLevelIds(site.plan_sources, site.plan_calibrations);
    return levels.map(level => ({
      id: level.id,
      name: level.name,
      sourceCount: site.plan_sources.filter(p => p.level_id === level.id).length,
      calibrated: calibrated.has(level.id),
    }));
  }, [site, levels]);

  const uncalibratedCount = levelStates.filter(l => !l.calibrated).length;

  /**
   * M01.S1 — le repère site. Posé au premier calage, jamais modifié ensuite.
   *
   * Le garde-fou était interrogé avec l'origine du premier calage. Depuis que
   * `plan_calibration` suit A5.2, cette ligne ne porte plus d'origine en
   * mètres : le panneau montre le repère du site et la date du premier calage,
   * et le garde-fou s'exerce à l'écriture, sur l'origine que le calage en
   * cours propose.
   */
  const origin = siteOrigin(site.site);
  const first = useMemo(() => firstCalibration(site.plan_calibrations), [site]);
  const originGuard = useMemo(() => {
    if (first === null || origin === null) return null;
    return guardSiteOrigin(site.site, origin);
  }, [site, first, origin]);

  const [levelId, setLevelId] = useState(levels[0]?.id ?? '');
  const [pointA, setPointA] = useState<PlanPoint | null>(null);
  const [pointB, setPointB] = useState<PlanPoint | null>(null);
  const [distance, setDistance] = useState('42.500');
  const [azimuth, setAzimuth] = useState('');
  // E6.2 — saisie numérique du point, équivalent clavier du clic sur la surface.
  const [entryX, setEntryX] = useState('');
  const [entryY, setEntryY] = useState('');
  const [announcement, setAnnouncement] = useState('');

  /**
   * Le point que la prochaine pose vise. Le clic place A, puis B, puis
   * recommence en A ; la saisie suit exactement le même cycle, pour que les
   * deux voies ne divergent jamais.
   */
  const nextPoint: 'a' | 'b' = pointA === null || pointB !== null ? 'a' : 'b';

  function placePoint(point: PlanPoint): void {
    if (pointA === null) { setPointA(point); return; }
    if (pointB === null) { setPointB(point); return; }
    setPointA(point);
    setPointB(null);
  }

  function announcePlacement(point: PlanPoint): void {
    setAnnouncement(t('conception.calibration.announce.placed', {
      point: t(`conception.calibration.points.${nextPoint}`),
      x: Math.round(point.x_px),
      y: Math.round(point.y_px),
    }));
  }

  function placeByPointer(point: PlanPoint): void {
    placePoint(point);
    announcePlacement(point);
  }

  /** Équivalent clavier du clic : le point saisi au chiffre près (E6.2). */
  function placeFromEntry(): void {
    // `Number('')` vaut 0 : sans ce rejet, presser le bouton sans rien saisir
    // poserait le point à l'origine du fond, ce qui fausserait l'échelle.
    if (entryX.trim() === '' || entryY.trim() === '') return;
    const x = Number(entryX.replace(',', '.'));
    const y = Number(entryY.replace(',', '.'));
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const point: PlanPoint = { x_px: x, y_px: y };
    placePoint(point);
    announcePlacement(point);
    setEntryX('');
    setEntryY('');
  }

  function reset(): void {
    setPointA(null);
    setPointB(null);
    setEntryX('');
    setEntryY('');
    setAnnouncement(t('conception.calibration.announce.reset'));
  }

  const parsedDistance = Number(distance.replace(',', '.'));
  const parsedAzimuth = azimuth.trim() === '' ? null : Number(azimuth.replace(',', '.'));

  const result = useMemo(() => {
    if (pointA === null || pointB === null) return null;
    return computeCalibration({
      a: pointA,
      b: pointB,
      real_distance_m: Number.isFinite(parsedDistance) ? parsedDistance : 0,
      north_azimuth_deg: parsedAzimuth !== null && Number.isFinite(parsedAzimuth) ? parsedAzimuth : null,
    });
  }, [pointA, pointB, parsedDistance, parsedAzimuth]);

  const calibration = result !== null && result.ok ? result.value : null;
  const findings = result === null ? [] : (result.ok ? result.warnings : result.findings);

  /** Étape courante : l'échelle tant que les deux points ne sont pas posés. */
  const currentStep: 'scale' | 'orientation' =
    pointA === null || pointB === null ? 'scale' : 'orientation';

  const metrics: readonly Metric[] = [
    {
      id: 'pixels',
      label: t('conception.calibration.metric.pixels'),
      value: calibration === null ? '—' : calibration.pixel_distance.toFixed(1),
      note: t('conception.calibration.unit.px'),
    },
    {
      id: 'resolution',
      label: t('conception.calibration.metric.resolution'),
      value: calibration === null ? '—' : calibration.resolution_px_per_m.toFixed(3),
      note: t('conception.calibration.unit.pxperm'),
    },
    {
      id: 'scale',
      label: t('conception.calibration.metric.scale'),
      value: calibration === null ? '—' : `1:${String(calibration.scale_denominator)}`,
    },
    {
      id: 'north',
      label: t('conception.calibration.metric.north'),
      value: calibration === null ? '—' : `${calibration.north_azimuth_deg.toFixed(1)}°`,
      severity: parsedAzimuth === null ? 'blocking' : 'valid',
    },
  ];

  return (
    <div>
      <ScreenHeader
        eyebrow={t('conception.calibration.eyebrow')}
        title={t('conception.calibration.title')}
        subtitle={t('conception.calibration.subtitle')}
        actions={[{ id: 'reset', label: t('conception.calibration.action.reset'), onSelect: reset }]}
      />

      <div style={{ marginBottom: SPACE.md }}>
        <StateBanner
          severity="info"
          message={t('conception.calibration.synthetic.message')}
          hint={t('conception.calibration.synthetic.hint')}
        />
      </div>

      <MetricRow metrics={metrics} />

      <div style={{ marginTop: SPACE.lg }}>
        <PanelGrid min={340}>
          <Panel title={t('conception.calibration.panel.surface')} note={t(`conception.calibration.step.${currentStep}`)} padded={false}>
            <div style={{ padding: SPACE.sm, borderBottom: '1px solid var(--border-hairline)' }}>
              <label style={{ ...LABEL_STYLE, display: 'flex', alignItems: 'center', gap: SPACE.sm }}>
                {t('conception.calibration.field.level')}
                <select
                  value={levelId}
                  onChange={(e) => { setLevelId(e.target.value); reset(); }}
                  style={FIELD_STYLE}
                >
                  {levels.map(level => (
                    <option key={level.id} value={level.id}>{level.name}</option>
                  ))}
                </select>
              </label>
            </div>
            <CalibrationSurface
              site={site}
              levelId={levelId}
              pointA={pointA}
              pointB={pointB}
              onPlace={placeByPointer}
            />
            <p style={{
              margin: 0,
              padding: `${String(SPACE.sm)}px ${String(SPACE.md)}px`,
              fontSize: TEXT.micro,
              color: 'var(--text-muted)',
            }}>
              {t('conception.calibration.surface.hint', { width: SURFACE_WIDTH, height: SURFACE_HEIGHT })}
            </p>
          </Panel>

          <Panel title={t('conception.calibration.panel.measure')}>
            <div style={{ display: 'grid', gap: SPACE.md }}>
              <Field
                label={t('conception.calibration.field.distance')}
                hint={t('conception.calibration.field.distance.hint')}
                value={distance}
                onChange={setDistance}
                inputMode="decimal"
              />
              <Field
                label={t('conception.calibration.field.azimuth')}
                hint={t('conception.calibration.field.azimuth.hint')}
                value={azimuth}
                onChange={setAzimuth}
                inputMode="decimal"
              />
              <div style={{ display: 'grid', gap: SPACE.xs }}>
                <span style={LABEL_STYLE}>{t('conception.calibration.points.title')}</span>
                <PointReadout label={t('conception.calibration.points.a')} point={pointA} empty={t('conception.calibration.points.empty')} />
                <PointReadout label={t('conception.calibration.points.b')} point={pointB} empty={t('conception.calibration.points.empty')} />
              </div>
              <div style={{ display: 'grid', gap: SPACE.md }}>
                <Field
                  label={t('conception.calibration.field.x')}
                  hint={t('conception.calibration.field.px')}
                  value={entryX}
                  onChange={setEntryX}
                  inputMode="decimal"
                />
                <Field
                  label={t('conception.calibration.field.y')}
                  hint={t('conception.calibration.field.px')}
                  value={entryY}
                  onChange={setEntryY}
                  inputMode="decimal"
                />
                <button type="button" style={BUTTON_STYLE} onClick={placeFromEntry}>
                  {t('conception.calibration.action.place', { point: t(`conception.calibration.points.${nextPoint}`) })}
                </button>
                <span style={{ fontSize: TEXT.micro, color: 'var(--text-muted)' }}>
                  {t('conception.calibration.entry.note')}
                </span>
              </div>
            </div>
            <Note>{t('conception.calibration.plausible.note', {
              min: DEFAULT_PLAUSIBLE_RESOLUTION.min_px_per_m,
              max: DEFAULT_PLAUSIBLE_RESOLUTION.max_px_per_m,
              separation: MIN_POINT_SEPARATION_PX,
            })}</Note>
          </Panel>

          <Panel title={t('conception.calibration.panel.levels')} padded={false}>
            <div style={{ padding: SPACE.sm }}>
              <StateBanner
                severity={uncalibratedCount === 0 ? 'valid' : 'blocking'}
                message={uncalibratedCount === 0
                  ? t('conception.calibration.levels.clean')
                  : t('conception.calibration.levels.blocking', { count: uncalibratedCount })}
              />
            </div>
            <DataTable
              columns={LEVEL_COLUMNS(t)}
              rows={levelStates}
              rowKey={(row) => row.id}
              empty={t('conception.calibration.levels.empty')}
            />
            <div style={{ padding: `0 ${String(SPACE.md)}px` }}>
              <Note>{t('conception.calibration.levels.note')}</Note>
            </div>
          </Panel>

          <Panel title={t('conception.calibration.panel.frame')}>
            <div style={{ display: 'grid', gap: SPACE.sm }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: SPACE.md }}>
                <span style={LABEL_STYLE}>{t('conception.calibration.frame.origin')}</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: TEXT.small }}>
                  {origin === null
                    ? t('conception.calibration.frame.unposed')
                    : `${origin.x_m.toFixed(3)} · ${origin.y_m.toFixed(3)} m`}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: SPACE.md }}>
                <span style={LABEL_STYLE}>{t('conception.calibration.frame.first')}</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: TEXT.small }}>
                  {first === null
                    ? t('conception.calibration.frame.first.unknown')
                    : (first.calibrated_at ?? t('conception.calibration.frame.first.unknown'))}
                </span>
              </div>
              <StateBanner
                severity={origin === null ? 'info' : 'valid'}
                message={origin === null
                  ? t('conception.calibration.frame.message.unposed')
                  : t('conception.calibration.frame.message.locked')}
              />
              {originGuard !== null && !originGuard.ok && (
                <FindingList
                  findings={originGuard.findings}
                  empty={t('conception.calibration.findings.empty')}
                />
              )}
            </div>
            <Note>{t('conception.calibration.frame.note')}</Note>
          </Panel>

          <Panel title={t('conception.calibration.panel.findings')}>
            <FindingList findings={findings} empty={t('conception.calibration.findings.empty')} />
            <Note>{t('conception.calibration.findings.note')}</Note>
          </Panel>
        </PanelGrid>
      </div>

      <Note>{t('conception.calibration.note')}</Note>

      <p
        role="status"
        aria-live="polite"
        style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}
      >
        {announcement}
      </p>

      <h2 style={{ ...LABEL_STYLE, margin: `${String(SPACE.xl)}px 0 0` }}>
        {t('conception.measured.section')}
      </h2>
      <MeasuredCalibrationPanel key={levelId} site={site} levelId={levelId} />
    </div>
  );
}


type PointReadoutProps = {
  readonly label: string;
  readonly point: PlanPoint | null;
  readonly empty: string;
};

function PointReadout({ label, point, empty }: PointReadoutProps): JSX.Element {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: SPACE.md, fontSize: TEXT.small }}>
      <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
      <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>
        {point === null ? empty : `${point.x_px.toFixed(0)} · ${point.y_px.toFixed(0)}`}
      </span>
    </div>
  );
}
