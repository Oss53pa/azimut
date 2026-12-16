import { type JSX } from 'react';
import {
  Panel,
  Toolbar,
  StatusBar,
  TextField,
  SelectField,
  NumericField,
  Button,
  StateBanner,
  SPACE,
  TEXT,
} from '../components/ui/index.js';
import { ScreenStates } from '../app/templates/index.js';
import type { ToolbarItem, StatusItem } from '../components/ui/index.js';
import type { ScreenState } from '../app/templates/index.js';
import { useI18n } from '../i18n/useI18n.js';
import { getErrorMessage } from '@azimut/core-model';
import type { ErrorCode, Finding, Point } from '@azimut/core-model';
import { FOOTPRINT_TOOLS, FOOTPRINT_SHORTCUTS } from '../state/footprint-shortcuts.js';
import type { FootprintTool } from '../state/footprint-shortcuts.js';
import { FOOTPRINT_KINDS, UNIT_CODE_MAX } from '../state/footprint-input.js';
import type { FootprintKind } from '../state/footprint-input.js';
import { SyncIndicator } from './SyncIndicator.js';
import { PresenceIndicator } from './PresenceIndicator.js';

/**
 * M3 (partie M) — écran de tracé des empreintes.
 *
 * Trois colonnes, comme la structure du document : les calques et les outils à
 * gauche, la zone de travail au centre, les propriétés à droite, une barre
 * d'état en bas.
 *
 * « La saisie numérique des sommets est le moyen le plus précis et le seul
 * accessible au clavier. Elle figure dans le panneau, pas dans un menu
 * secondaire. » Les sommets sont donc éditables un par un, à droite, sans
 * qu'aucun geste soit nécessaire.
 */
export type FootprintsScreenProps = {
  readonly state: ScreenState;
  readonly tool: FootprintTool;
  readonly onTool: (tool: FootprintTool) => void;
  /** Le contour en cours de tracé, quantifié. */
  readonly vertices: readonly Point[];
  readonly onVertex: (index: number, axis: 'x_m' | 'y_m', value: number | null) => void;
  readonly unitCode: string;
  readonly onUnitCode: (value: string) => void;
  readonly kind: FootprintKind;
  readonly onKind: (kind: FootprintKind) => void;
  /** Calculée, en lecture seule (M3, partie M). */
  readonly areaM2: number | null;
  readonly findings: readonly Finding[];
  readonly warnings: readonly Finding[];
  readonly footprintCount: number;
  readonly onClose: () => void;
  readonly onAbandon: () => void;
  /**
   * M3 (partie M), « Actions en série » : « La duplication en série est
   * l'action qui fait gagner le plus de temps sur une galerie à trame
   * régulière, elle est en évidence et non enfouie. »
   *
   * Elle est donc dans le panneau, sous les propriétés, et non derrière un
   * menu. Le pas et le nombre de copies s'y saisissent, ce qui la rend
   * accessible au clavier au même titre que les sommets.
   */
  readonly series: SeriesDraft;
  readonly onSeries: (field: keyof SeriesDraft, value: number | null) => void;
  /**
   * Le code de l'empreinte dont la série part, ou `null` si aucune n'a encore
   * été fermée. L'écran nomme ce sujet : une duplication dont on ne sait pas
   * ce qu'elle duplique est une action au hasard.
   */
  readonly seriesReference: string | null;
  readonly onDuplicate: () => void;
  readonly children?: JSX.Element;
  /**
   * T-1.3 et T-1.2c — ce qui se fait sur les empreintes déjà tracées (volume,
   * division, fusion), sous les propriétés, dans la colonne qui défile : la
   * zone de travail garde sa hauteur (F5.1).
   */
  readonly aside?: JSX.Element;
};

/** Les trois nombres d'une série : le pas, et le nombre de copies. */
export type SeriesDraft = {
  readonly dx_m: number;
  readonly dy_m: number;
  readonly count: number;
};

export function FootprintsScreen(props: FootprintsScreenProps): JSX.Element {
  const { t, lang } = useI18n();
  const { vertices, findings } = props;

  function messageFor(...codes: readonly string[]): string | undefined {
    const found = findings.find(f => codes.includes(f.code));
    return found === undefined
      ? undefined
      : getErrorMessage(found.code as ErrorCode, lang) ?? found.code;
  }

  const tools: readonly ToolbarItem[] = FOOTPRINT_TOOLS.map(item => ({
    id: item.tool,
    label: t(item.labelKey),
    key: item.key,
  }));

  const status: readonly StatusItem[] = [
    { id: 'count', label: t('conception.fp.status.count'), value: String(props.footprintCount) },
    { id: 'vertices', label: t('conception.fp.status.vertices'), value: String(vertices.length) },
    {
      id: 'anomalies',
      label: t('conception.fp.status.anomalies'),
      value: String(findings.length),
    },
  ];

  return (
    <ScreenStates
      state={props.state}
      // M3 (partie M) : « Vide | Plan calé visible, invitation à tracer la
      // première cellule, outil cellule déjà actif. » L'état vide s'ajoute à
      // la zone de travail, il ne la remplace pas.
      emptyKeepsContent
      invitation={{
        message: t('conception.fp.empty.message'),
        actionLabel: t('conception.fp.empty.action'),
        onAction: () => { props.onTool('cell'); },
      }}
      skeleton={<StateBanner severity="info" message={t('conception.fp.loading')} />}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: SPACE.md, flex: 1, minHeight: 0 }}>
        <div style={{ display: 'flex', flex: 1, gap: SPACE.md, alignItems: 'stretch', minHeight: 0 }}>
          <Toolbar
            label={t('conception.fp.toolbar')}
            items={tools}
            active={props.tool}
            onSelect={id => { props.onTool(id as FootprintTool); }}
          />

          {/* F5.1 — la zone a une hauteur fixe (son repère en dépend) : trop haute, elle défile en elle-même. */}
          <div style={{ flex: 1, minWidth: 0, minHeight: 0, overflowY: 'auto' }}>
            {props.children}
          </div>

          {/* F5.1 — le panneau défile en lui-même, la zone de travail garde sa hauteur. */}
          <div style={{ overflowY: 'auto', minHeight: 0 }}>
            <Panel title={t('conception.fp.properties')}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: SPACE.md, padding: SPACE.md, minWidth: 260 }}>
                <TextField
                  label={t('conception.fp.field.code')}
                  value={props.unitCode}
                  onChange={props.onUnitCode}
                  maxLength={UNIT_CODE_MAX}
                  error={messageFor('DATA.UNIT_CODE_REQUIRED', 'DATA.CODE_DUPLICATE')}
                />

                <SelectField
                  label={t('conception.fp.field.kind')}
                  value={props.kind}
                  options={FOOTPRINT_KINDS.map(kind => ({
                    value: kind,
                    label: t(kindKey(kind)),
                  }))}
                  onChange={value => { props.onKind(value as FootprintKind); }}
                />

                {/* M7.3 (partie M) : calculée, lecture seule, et dite telle. */}
                <NumericField
                  label={t('conception.fp.field.area')}
                  unit={t('conception.unit.square_metre')}
                  value={props.areaM2}
                  onChange={() => { /* lecture seule */ }}
                  computed
                />

                <VertexTable vertices={vertices} onVertex={props.onVertex} />

                <SeriesFields
                  series={props.series}
                  onSeries={props.onSeries}
                  reference={props.seriesReference}
                  onDuplicate={props.onDuplicate}
                />
              </div>
            </Panel>
            {/* La colonne garde la largeur des propriétés : ce qui s'y ajoute
                s'y plie, sans rétrécir la zone de travail. */}
            {props.aside !== undefined && (
              <div style={{ contain: 'inline-size', display: 'grid', gap: SPACE.md, marginTop: SPACE.md }}>{props.aside}</div>
            )}
          </div>
        </div>

        <Anomalies findings={findings} lang={lang} severity="blocking" />
        <Anomalies findings={props.warnings} lang={lang} severity="warning" />

        <div style={{ display: 'flex', gap: SPACE.sm }}>
          <Button rank="secondary" onClick={props.onAbandon} disabled={vertices.length === 0}>
            {t('conception.fp.action.abandon')}
          </Button>
          <Button rank="primary" onClick={props.onClose} disabled={vertices.length < 3}>
            {t('conception.fp.action.close')}
          </Button>
        </div>

        <StatusBar items={status}>
          <span style={{ color: 'var(--text-muted)' }}>
            {FOOTPRINT_SHORTCUTS.map(s =>
              `${s.ctrl ? 'Ctrl+' : ''}${s.key} ${t(s.labelKey)}`).join(' · ')}
          </span>
          <SyncIndicator /><PresenceIndicator />
        </StatusBar>
      </div>
    </ScreenStates>
  );
}

/**
 * M3 (partie M) : « Coordonnées des sommets | numérique | saisissables
 * individuellement, mètres, 3 décimales ».
 *
 * C'est le moyen le plus précis, et le seul accessible au clavier : il est
 * donc dans le panneau, pas dans un menu.
 */
function VertexTable({ vertices, onVertex }: {
  readonly vertices: readonly Point[];
  readonly onVertex: (index: number, axis: 'x_m' | 'y_m', value: number | null) => void;
}): JSX.Element {
  const { t } = useI18n();
  return (
    <fieldset style={{ border: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: SPACE.sm }}>
      <legend style={{ fontSize: TEXT.micro, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-secondary)' }}>
        {t('conception.fp.field.vertices')}
      </legend>
      {vertices.map((vertex, index) => (
        <div key={index} style={{ display: 'flex', gap: SPACE.sm }}>
          <NumericField
            label={t('conception.fp.field.vertex_x', { n: String(index + 1) })}
            unit={t('conception.unit.metre')}
            value={vertex.x_m}
            step={0.001}
            onChange={value => { onVertex(index, 'x_m', value); }}
          />
          <NumericField
            label={t('conception.fp.field.vertex_y', { n: String(index + 1) })}
            unit={t('conception.unit.metre')}
            value={vertex.y_m}
            step={0.001}
            onChange={value => { onVertex(index, 'y_m', value); }}
          />
        </div>
      ))}
    </fieldset>
  );
}

function Anomalies({ findings, lang, severity }: {
  readonly findings: readonly Finding[];
  readonly lang: string;
  readonly severity: 'blocking' | 'warning';
}): JSX.Element | null {
  if (findings.length === 0) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: SPACE.xs }}>
      {findings.map(finding => (
        <StateBanner
          key={finding.code}
          severity={severity}
          message={getErrorMessage(finding.code as ErrorCode, lang === 'en' ? 'en' : 'fr') ?? finding.code}
        />
      ))}
    </div>
  );
}

function kindKey(kind: FootprintKind):
'conception.fp.kind.cell' | 'conception.fp.kind.circulation' | 'conception.fp.kind.technical' | 'conception.fp.kind.vertical_core' {
  return kind === 'cell' ? 'conception.fp.kind.cell'
    : kind === 'circulation' ? 'conception.fp.kind.circulation'
      : kind === 'technical' ? 'conception.fp.kind.technical'
        : 'conception.fp.kind.vertical_core';
}

/**
 * M3 (partie M) — la duplication en série, en évidence dans le panneau.
 *
 * Le bouton est refusé tant qu'aucune empreinte n'a été fermée : la série
 * part de la dernière tracée, et l'écran le dit plutôt que de laisser presser
 * une action sans sujet. Un pas nul n'est pas refusé — deux copies au même
 * endroit se recouvrent, et M3 fait du recouvrement un avertissement.
 */
function SeriesFields({ series, onSeries, reference, onDuplicate }: {
  readonly series: SeriesDraft;
  readonly onSeries: (field: keyof SeriesDraft, value: number | null) => void;
  readonly reference: string | null;
  readonly onDuplicate: () => void;
}): JSX.Element {
  const { t } = useI18n();
  return (
    <fieldset style={{ border: 'none', margin: 0, padding: 0 }}>
      <legend style={{ padding: 0, marginBottom: SPACE.sm }}>{t('conception.fp.series.title')}</legend>
      <div style={{ display: 'flex', flexDirection: 'column', gap: SPACE.sm }}>
        <NumericField
          label={t('conception.fp.series.dx')}
          unit={t('conception.unit.metre')}
          value={series.dx_m}
          step={0.001}
          onChange={value => { onSeries('dx_m', value); }}
        />
        <NumericField
          label={t('conception.fp.series.dy')}
          unit={t('conception.unit.metre')}
          value={series.dy_m}
          step={0.001}
          onChange={value => { onSeries('dy_m', value); }}
        />
        <NumericField
          label={t('conception.fp.series.count')}
          unit={t('conception.unit.copies')}
          value={series.count}
          step={1}
          min={1}
          onChange={value => { onSeries('count', value); }}
        />
        <StateBanner
          severity="info"
          message={reference === null
            ? t('conception.fp.series.none')
            : `${t('conception.fp.series.reference', { code: reference })} ${t('conception.fp.series.hint')}`}
        />
        <Button rank="secondary" onClick={onDuplicate} disabled={reference === null}>
          {t('conception.fp.series.action')}
        </Button>
      </div>
    </fieldset>
  );
}
