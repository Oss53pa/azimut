import { type JSX, type ReactNode, useEffect, useMemo, useState } from 'react';
import type { ViewId } from '../views.js';
import { SiteDataProvider } from '../context/SiteDataContext.js';
import { SiteSinkContext } from '../context/site-writer.js';
import { ObjectLockContext } from '../context/object-lock.js';
import { useShellJournal } from '../state/use-shell-journal.js';
import { useShellPropagation } from '../state/use-shell-propagation.js';
import { PropagationBanner } from './PropagationBanner.js';
import { I18nProvider } from '../i18n/index.js';
import {
  appRepository, useSite, useSiteList, useSiteVocabularyLoad, useWayfindingRegistryLoad,
} from '../data/index.js';
import { Sidebar } from './Sidebar.js';
import { HeaderBar } from './HeaderBar.js';
import { SiteGate } from './SiteGate.js';
import { ViewRouter } from './ViewRouter.js';
import { CommandPalette } from './CommandPalette.js';
import { ScreenTrail } from './ScreenTrail.js';
import { commandEntries } from './command-search.js';
import { requestedAfterNavigate, viewAfterOpen } from '../state/requested-view.js';
import { useSessionIdentity } from '../auth/identity.js';
import { navigateTo } from '../app/useCurrentRoute.js';
import { MEMBERS_ROUTE } from '../app/routes.js';

const COLLAPSED_KEY = 'azimut.studio.sidebar.collapsed';

/** Le menu replié est une commodité du poste : lue sans garantie. */
function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

function writeCollapsed(value: boolean): void {
  try {
    window.localStorage.setItem(COLLAPSED_KEY, value ? '1' : '0');
  } catch {
    // Stockage refusé (navigation privée) : le réglage vaut pour la session.
  }
}

/** L'atelier occupe toute la surface : pas de marge, fond de plan à vif. */
function isAtelierView(view: ViewId): boolean {
  return view === 'editor' || view === 'floor-plans';
}

/**
 * `routeView` : l'écran que l'adresse impose. Seul celui des membres en a une
 * (`/organisation/membres`) ; les autres vues naviguent par état.
 */
export function Shell({ routeView }: { readonly routeView?: 'members' | undefined } = {}): JSX.Element {
  // Le dépôt est construit une fois : il porte l'origine de la donnée, et
  // changer d'identité en cours de session relancerait tous les chargements.
  const repository = useMemo(() => appRepository(), []);

  const [currentView, setCurrentView] = useState<ViewId>(routeView ?? 'dashboard');
  const identity = useSessionIdentity();
  // AUTH.7 — l'entrée n'est montrée qu'à qui peut s'en servir : un
  // administrateur connecté. Le mode local n'a pas de comptes.
  const showMembers = identity.userId !== null && identity.actor === 'admin';
  const [siteId, setSiteId] = useState('');
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [searching, setSearching] = useState(false);

  // L'adresse suit l'écran des membres, dans les deux sens : y entrer par la
  // barre latérale l'écrit, en sortir la rend, et le retour du navigateur
  // ramène l'écran que l'adresse désigne.
  useEffect(() => {
    if (routeView === 'members') setCurrentView('members');
    else setCurrentView(view => (view === 'members' ? 'dashboard' : view));
  }, [routeView]);

  const list = useSiteList(repository);
  const site = useSite(repository, siteId);
  const siteReady = site.state.status === 'ready';
  // L'écran demandé alors qu'aucun site n'est ouvert : le choix du site le
  // nomme, et l'ouverture du site y mène.
  const [requested, setRequested] = useState<ViewId | null>(null);
  useEffect(() => {
    if (siteReady) setRequested(null);
  }, [siteReady]);

  function go(view: ViewId): void {
    if (view === 'members') navigateTo(MEMBERS_ROUTE.pattern);
    else if (routeView === 'members') navigateTo('/');
    setCurrentView(view);
  }

  function navigate(view: ViewId): void {
    setRequested(requestedAfterNavigate(siteReady, view));
    go(view);
  }
  const vocabulary = useSiteVocabularyLoad(repository, siteId);
  const wayfinding = useWayfindingRegistryLoad(repository, siteId);
  // S6.6c — l'émetteur des écrans de la coquille, et le suivi du journal du
  // site ouvert : ce qu'un autre poste écrit relit le site ici.
  const { sink, lockConfig, received, clearReceived } = useShellJournal(site.state.status === 'ready' ? siteId : '', site.refresh);
  // S6.5, S-21 — les anomalies du graphe introduites par des commandes reçues.
  const propagation = useShellPropagation(site.state.status === 'ready' ? site.state.value : null, received, clearReceived);

  // Aucun site ouvert : le premier de la liste l'est, pour que l'application
  // s'ouvre sur du contenu plutôt que sur un choix vide.
  useEffect(() => {
    if (siteId !== '') return;
    if (list.state.status !== 'ready') return;
    const first = list.state.value[0];
    if (first !== undefined) setSiteId(first.id);
  }, [siteId, list.state]);

  // Ctrl K (Cmd K) ouvre la recherche depuis n'importe quel écran.
  useEffect(() => {
    function onKey(e: KeyboardEvent): void {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearching(open => !open);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); };
  }, []);

  function toggleCollapsed(): void {
    setCollapsed(prev => {
      writeCollapsed(!prev);
      return !prev;
    });
  }

  function openSite(id: string): void {
    setSiteId(id);
    go(viewAfterOpen(requested));
    setRequested(null);
  }

  function retry(): void {
    list.reload();
    site.reload();
    vocabulary.reload();
  }

  const sites = list.state.status === 'ready' ? list.state.value : [];

  /**
   * Le cadre : en-tête, barre latérale, zone principale, recherche.
   * `navView` est l'entrée que la barre latérale marque active ; elle diffère
   * de l'écran retenu quand le choix du site occupe la zone principale.
   */
  function frame(main: ReactNode, trail = true, navView: ViewId | null = currentView): JSX.Element {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
        <HeaderBar
          onNavigate={navigate}
          onOpenSearch={() => { setSearching(true); }}
          sites={sites}
          currentSiteId={siteId}
          onOpenSite={openSite}
        />
        <PropagationBanner findings={propagation} />
        <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
          <Sidebar
            currentView={navView}
            onNavigate={navigate}
            collapsed={collapsed}
            onToggleCollapsed={toggleCollapsed}
            showMembers={showMembers}
          />
          <main style={{
            flex: 1,
            padding: isAtelierView(currentView) ? 0 : '24px 32px',
            background: isAtelierView(currentView)
              ? 'var(--surface-canvas)'
              : 'var(--surface-page)',
            overflow: 'auto',
            minWidth: 0,
          }}>
            {trail && !isAtelierView(currentView) && (
              <ScreenTrail view={currentView} onNavigate={navigate} />
            )}
            {main}
          </main>
        </div>
        {searching && (
          <CommandPalette
            onNavigate={navigate}
            onClose={() => { setSearching(false); }}
          />
        )}
      </div>
    );
  }

  if (site.state.status !== 'ready') {
    // Aucun site chargé : le cadre reste, pour que la barre latérale soit le
    // seul chemin vers chaque écran, celui des membres compris (AUTH.7). Ce
    // dernier ne porte sur aucun site ; tout autre écran cède la place au
    // choix du site, sans fil d'Ariane ni entrée active, puisque ce qui est à
    // l'écran n'est aucune entrée de la barre.
    const onMembers = currentView === 'members';
    const requestedKey = requested === null ? undefined
      : commandEntries().find(e => e.view === requested)?.labelKey;
    const main = onMembers
      ? <ViewRouter view="members" siteKey={siteId} onNavigate={navigate} onOpenSite={openSite} />
      : (
        <SiteGate
          repository={repository}
          siteState={site.state}
          listState={list.state}
          onOpenSite={openSite}
          onRetry={retry}
          requestedLabelKey={requestedKey}
        />
      );
    return <I18nProvider>{frame(main, onMembers, onMembers ? 'members' : null)}</I18nProvider>;
  }

  return (
    <SiteDataProvider
      site={site.state.value}
      vocabulary={vocabulary.state}
      wayfinding={wayfinding.state}
      onReload={site.refresh}
    >
      <SiteSinkContext.Provider value={sink}>
      <ObjectLockContext.Provider value={lockConfig}>
      <I18nProvider>
        {frame(
          <ViewRouter
            view={currentView}
            siteKey={siteId}
            onNavigate={navigate}
            onOpenSite={openSite}
          />,
        )}
      </I18nProvider>
      </ObjectLockContext.Provider>
      </SiteSinkContext.Provider>
    </SiteDataProvider>
  );
}
