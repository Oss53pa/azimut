import { SafeSvg } from '../components/SafeSvg.js';
import { type JSX, useMemo, useState } from 'react';
import { useSiteData } from '../context/useSiteData.js';
import { useI18n } from '../i18n/useI18n.js';
import { guardCharterOnSafety, checkFaceContentFit } from '@azimut/engine-graph';
import type { CharterApplication, TextMeasure } from '@azimut/engine-graph';
import { supportTypologyOf, type Finding, codePointCompare } from '@azimut/core-model';
import type { ViewId } from '../views.js';
import { Panel, Tag, SPACE, TEXT, LABEL_STYLE } from '../components/ui/index.js';
import { PanelGrid, Note } from '../app/templates/index.js';
import { ScreenHeader, MetricRow, type Metric, type ScreenAction } from '../app/templates/index.js';
import { FindingList } from './message-schedule/FindingList.js';
import { renderPreview, FACE_THEME, PREVIEW_FONT_FAMILY } from './signage/face-preview.js';
import { UntypedSupportsBanner } from './signage/UntypedSupportsBanner.js';

type SignageViewProps = {
  readonly onNavigate: (view: ViewId) => void;
};

/**
 * Mesure de texte d'aperçu. Approximation déclarée : la largeur moyenne d'un
 * glyphe vaut 0,55 cadratin. Le compilateur, lui, mesure sur les métriques
 * réelles de la police embarquée (M04.G9) ; cet écran n'est qu'un aperçu et le dit.
 */
const PREVIEW_GLYPH_RATIO = 0.55;
const previewMeasure: TextMeasure = (text, fontSizeMm) =>
  text.length * fontSizeMm * PREVIEW_GLYPH_RATIO;

/**
 * Une application de charte d'essai sur le registre de sécurité, pour que
 * l'écran montre le refus plutôt que de l'affirmer (invariant 3).
 */
const SAFETY_PROBE: readonly CharterApplication[] = [
  {
    target_id: 'probe',
    target_registry: 'safety',
    change_kind: 'color',
    field: 'fill',
    value: 'charte-client',
  },
];

/**
 * Module 04 — la signalétique.
 *
 * Une face est une vue : son contenu est résolu depuis le graphe et l'annuaire
 * au moment du rendu. Cet écran montre ce que le moteur compose, les contrôles
 * qui s'y appliquent, et le volume à compiler.
 */
export function SignageView({ onNavigate }: SignageViewProps): JSX.Element {
  const site = useSiteData();
  const { t, lang } = useI18n();

  const templates = useMemo(
    () => [...site.face_templates].sort((a, b) => codePointCompare(a.id, b.id)),
    [site],
  );
  const [selectedId, setSelectedId] = useState(templates[0]?.id ?? '');
  const selected = templates.find(tpl => tpl.id === selectedId);
  const profile = site.travel_profiles[0];

  const preview = useMemo(() => {
    if (selected === undefined || profile === undefined) return null;
    return renderPreview(site, selected, profile, lang);
  }, [site, selected, profile, lang]);

  const fitFindings = useMemo<readonly Finding[]>(() => {
    if (preview === null) return [];
    return checkFaceContentFit(
      preview.face,
      {
        width_mm: preview.width_mm,
        height_mm: preview.height_mm,
        theme: FACE_THEME,
        font_family: PREVIEW_FONT_FAMILY,
        lang,
      },
      previewMeasure,
    );
  }, [preview, lang]);

  const safetyGuard = useMemo(() => guardCharterOnSafety(site, SAFETY_PROBE), [site]);

  /** Faces à compiler : une par face déclarée de chaque typologie implantée. */
  const facesToCompile = useMemo(() => {
    // Chaque support compte les faces de sa typologie (A5.6). Un support qui
    // n'en porte pas prend la première du site ; la note de l'écran le dit.
    const firstType = site.support_types[0];
    return site.supports.reduce(
      (n, support) => n + ((supportTypologyOf(site.support_types, support) ?? firstType)?.face_count ?? 0),
      0,
    );
  }, [site]);

  const metrics: readonly Metric[] = [
    { id: 'templates', label: t('conception.signage.metric.templates'), value: String(templates.length) },
    { id: 'types', label: t('conception.signage.metric.types'), value: String(site.support_types.length) },
    { id: 'supports', label: t('conception.signage.metric.supports'), value: String(site.supports.length) },
    { id: 'faces', label: t('conception.signage.metric.faces'), value: String(facesToCompile) },
    {
      id: 'fit',
      label: t('conception.signage.metric.fit'),
      value: String(fitFindings.length),
      severity: fitFindings.length > 0 ? 'warning' : 'valid',
    },
  ];

  const actions: readonly ScreenAction[] = [
    { id: 'templates', label: t('conception.signage.action.templates'), onSelect: () => { onNavigate('templates'); } },
    { id: 'proofs', label: t('conception.signage.action.proofs'), onSelect: () => { onNavigate('proofs'); } },
    { id: 'faces', label: t('conception.signage.action.faces'), primary: true, onSelect: () => { onNavigate('faces'); } },
  ];

  return (
    <div>
      <ScreenHeader
        eyebrow={t('conception.signage.eyebrow')}
        title={t('conception.signage.title')}
        subtitle={t('conception.signage.subtitle')}
        actions={actions}
      />

      <UntypedSupportsBanner assumedTypeKey={site.support_types[0]?.key ?? ''} />
      <MetricRow metrics={metrics} />

      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: SPACE.sm,
        margin: `${String(SPACE.lg)}px 0 ${String(SPACE.sm)}px`,
      }}>
        <span style={{ ...LABEL_STYLE, alignSelf: 'center' }}>{t('conception.signage.templates.label')}</span>
        {templates.map(template => (
          <button
            key={template.id}
            type="button"
            onClick={() => { setSelectedId(template.id); }}
            style={{
              border: `1px solid ${selectedId === template.id ? 'var(--accent)' : 'var(--border-interactive)'}`,
              background: selectedId === template.id ? 'var(--accent-soft)' : 'var(--surface-panel)',
              color: selectedId === template.id ? 'var(--accent)' : 'var(--text-primary)',
              borderRadius: 4,
              padding: '4px 12px',
              fontSize: TEXT.small,
              fontFamily: 'inherit',
              cursor: 'pointer',
            }}
          >
            {template.name}
          </button>
        ))}
      </div>

      <PanelGrid min={320}>
        <Panel
          title={t('conception.signage.panel.preview')}
          note={preview === null ? undefined : `${String(preview.width_mm)} × ${String(preview.height_mm)} mm`}
        >
          {preview === null ? (
            <p style={{ margin: 0, fontSize: TEXT.small, color: 'var(--text-muted)' }}>
              {profile === undefined ? t('conception.signage.preview.noprofile') : t('conception.signage.preview.none')}
            </p>
          ) : (
            <>
              <SafeSvg
                style={{ border: '1px solid var(--border-hairline)', borderRadius: 4, overflow: 'hidden' }}
              profile="render"
              markup={preview.svg}
            />
              <p style={{ margin: `${String(SPACE.sm)}px 0 0`, fontSize: TEXT.micro, color: 'var(--text-muted)' }}>
                {t('conception.signage.preview.node', { label: preview.node.label, kind: preview.node.kind })}
              </p>
            </>
          )}
        </Panel>

        <Panel title={t('conception.signage.panel.blocks')} note={String(selected?.blocks.length ?? 0)}>
          {selected === undefined ? (
            <p style={{ margin: 0, fontSize: TEXT.small, color: 'var(--text-muted)' }}>
              {t('conception.signage.blocks.none')}
            </p>
          ) : (
            <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: SPACE.xs }}>
              {[...selected.blocks]
                .sort((a, b) => a.ordinal - b.ordinal)
                .map(block => (
                  <li
                    key={`${block.kind}-${String(block.ordinal)}`}
                    style={{ display: 'flex', justifyContent: 'space-between', gap: SPACE.md, fontSize: TEXT.small }}
                  >
                    <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>
                      {block.kind}
                    </span>
                    <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                      {`${String(block.region.w_pct)} × ${String(block.region.h_pct)} %`}
                    </span>
                  </li>
                ))}
            </ul>
          )}
          <Note>{t('conception.signage.blocks.note')}</Note>
        </Panel>

        <Panel title={t('conception.signage.panel.checks')}>
          <FindingList findings={fitFindings} empty={t('conception.signage.checks.empty')} limit={8} />
          <div style={{ marginTop: SPACE.md }}>
            <Tag
              label={safetyGuard.ok ? t('conception.signage.safety.breached') : t('conception.signage.safety.intact')}
              severity={safetyGuard.ok ? 'blocking' : 'valid'}
            />
          </div>
          <Note>{t('conception.signage.safety.note')}</Note>
        </Panel>

        <Panel title={t('conception.signage.panel.determinism')}>
          <dl style={{ margin: 0, display: 'grid', gap: SPACE.xs, fontSize: TEXT.small }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: SPACE.md }}>
              <dt style={{ color: 'var(--text-secondary)' }}>{t('conception.signage.determinism.faces')}</dt>
              <dd style={{ margin: 0, fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>
                {String(facesToCompile)}
              </dd>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: SPACE.md }}>
              <dt style={{ color: 'var(--text-secondary)' }}>{t('conception.signage.determinism.measure')}</dt>
              <dd style={{ margin: 0, fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>
                {String(PREVIEW_GLYPH_RATIO)}
              </dd>
            </div>
          </dl>
          <Note>{t('conception.signage.determinism.note')}</Note>
        </Panel>
      </PanelGrid>

      <Note>{t('conception.signage.note')}</Note>
    </div>
  );
}
