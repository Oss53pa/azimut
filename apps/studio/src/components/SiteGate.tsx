import { type JSX } from 'react';
import { useI18n } from '../i18n/useI18n.js';
import type { UiMessageKey } from '../i18n/messages.js';
import { sitesByName } from '../state/site-order.js';
import { rulesPackLabel } from '../state/rules-pack-label.js';
import type { AsyncState, RepositoryError, SiteRepository, SiteSummary } from '../data/index.js';
import {
  Panel,
  StateBanner,
  DataTable,
  Tag,
  SPACE,
  TEXT,
  BUTTON_STYLE,
  PRIMARY_BUTTON_STYLE,
  LABEL_STYLE,
  type Column,
} from './ui/index.js';
import { Note } from '../app/templates/index.js';

type SiteGateProps = {
  readonly repository: SiteRepository;
  readonly siteState: AsyncState<unknown>;
  readonly listState: AsyncState<readonly SiteSummary[]>;
  readonly onOpenSite: (siteId: string) => void;
  readonly onRetry: () => void;
  /**
   * Le nom de l'écran demandé depuis la barre latérale ou la recherche, quand
   * aucun site n'est ouvert : le choix du site le dit, au lieu d'ignorer le clic.
   */
  readonly requestedLabelKey?: UiMessageKey | undefined;
};

/**
 * Ce que l'application montre tant qu'aucun site n'est chargé.
 *
 * Quatre situations, et aucune ne se confond avec une autre : le dépôt répond
 * et n'a rien, il ne répond pas, le chargement est en cours, ou il a échoué.
 * Aucun écran vide ne passe pour une réussite.
 */
export function SiteGate(
  { repository, siteState, listState, onOpenSite, onRetry, requestedLabelKey }: SiteGateProps,
): JSX.Element {
  const { t, lang } = useI18n();
  const requestedLabel = requestedLabelKey === undefined ? undefined : t(requestedLabelKey);

  const failure: RepositoryError | null =
    siteState.status === 'failed' ? siteState.error
      : listState.status === 'failed' ? listState.error
        : null;

  const loading = siteState.status === 'loading' || listState.status === 'loading';
  const sites = listState.status === 'ready' ? sitesByName(listState.value, lang) : [];
  const empty = !loading && failure === null && sites.length === 0;

  const columns: readonly Column<SiteSummary>[] = [
    { id: 'name', header: t('conception.gate.col.name'), cell: s => s.name },
    { id: 'country', header: t('conception.gate.col.country'), cell: s => s.country_code },
    {
      id: 'pack',
      header: t('conception.gate.col.rulespack'),
      cell: s => rulesPackLabel(s.rules_bindings) ?? t('conception.gate.nopack'),
    },
    {
      id: 'open',
      header: t('conception.gate.col.action'),
      cell: s => (
        <button
          type="button"
          onClick={() => { onOpenSite(s.id); }}
          style={{ ...BUTTON_STYLE, padding: '2px 8px', fontSize: TEXT.micro }}
        >
          {t('conception.gate.action.open')}
        </button>
      ),
    },
  ];

  return (
    // Posé dans la zone principale de la coque (AUTH.7), qui porte la marge,
    // le fond et le défilement : il n'en reste qu'une colonne centrée.
    <div style={{ display: 'flex', justifyContent: 'center' }}>
      <div style={{ width: '100%', maxWidth: 720, display: 'grid', gap: SPACE.lg, alignContent: 'start' }}>
        <div>
          <div style={{ ...LABEL_STYLE, marginBottom: SPACE.xs }}>{t('conception.gate.eyebrow')}</div>
          <h1 style={{ margin: 0, fontSize: TEXT.title, fontWeight: 500, color: 'var(--text-primary)' }}>
            {t('conception.gate.title')}
          </h1>
        </div>

        <div style={{ display: 'flex', gap: SPACE.sm, alignItems: 'center', flexWrap: 'wrap' }}>
          <Tag
            label={t(repository.kind === 'reference' ? 'conception.gate.source.reference' : 'conception.gate.source.repository')}
            severity={repository.kind === 'reference' ? 'warning' : 'valid'}
          />
          <span style={{
            fontFamily: 'var(--font-mono)',
            fontSize: TEXT.micro,
            color: 'var(--text-muted)',
            overflowWrap: 'anywhere',
          }}>
            {repository.origin}
          </span>
        </div>

        {failure !== null && (
          <StateBanner
            severity={failure.failure === 'offline' ? 'warning' : 'blocking'}
            message={t(`conception.repo.failure.${failure.failure}`)}
            // Un clic retenu malgré l'échec : le bandeau le dit, à la suite
            // de ce qu'il faut faire pour s'en sortir.
            hint={requestedLabel === undefined
              ? t(`conception.repo.failure.${failure.failure}.hint`)
              : `${t(`conception.repo.failure.${failure.failure}.hint`)} ${t('conception.gate.requested.failure', { screen: requestedLabel })}`}
            // La ligne illisible, par sa table et son identifiant : ce qu'un
            // administrateur doit reprendre. Jamais son contenu.
            code={failure.failure === 'unreadable' ? failure.detail : undefined}
          />
        )}

        {loading && failure === null && (
          <StateBanner
            severity="info"
            message={t('conception.gate.loading')}
            // Un clic pendant le chargement est retenu : le bandeau le dit.
            hint={requestedLabel === undefined
              ? undefined
              : t('conception.gate.requested.loading', { screen: requestedLabel })}
          />
        )}

        {/* Un seul bandeau à la fois : l'écran demandé se fond dans l'état
            du dépôt vide ; une panne ou un chargement passe devant lui. */}
        {empty && (
          <StateBanner
            severity="warning"
            message={requestedLabel === undefined
              ? t('conception.gate.empty.message')
              : t('conception.gate.requested.empty', { screen: requestedLabel })}
            hint={requestedLabel === undefined
              ? t('conception.gate.empty.hint')
              : t('conception.gate.requested.empty.hint', { screen: requestedLabel })}
          />
        )}

        {requestedLabel !== undefined && sites.length > 0 && failure === null && !loading && (
          <StateBanner
            severity="info"
            message={t('conception.gate.requested', { screen: requestedLabel })}
            hint={t('conception.gate.requested.hint', { screen: requestedLabel })}
          />
        )}

        {sites.length > 0 && (
          <Panel title={t('conception.gate.panel.sites')} note={String(sites.length)} padded={false}>
            <DataTable columns={columns} rows={sites} rowKey={s => s.id} empty={t('conception.gate.empty.message')} />
          </Panel>
        )}

        <div>
          <button type="button" onClick={onRetry} style={PRIMARY_BUTTON_STYLE}>
            {t('conception.gate.action.retry')}
          </button>
        </div>

        {/* La note décrit la source réellement lue, comme le badge au-dessus. */}
        <Note>{t(repository.kind === 'reference' ? 'conception.gate.note' : 'conception.gate.note.repository')}</Note>
      </div>
    </div>
  );
}
