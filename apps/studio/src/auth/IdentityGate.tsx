/**
 * AUTH.4 — choisir l'organisation sous laquelle travailler, puis la poser
 * pour tous les écrans.
 *
 * T-0.5 : « un utilisateur sans organisation ne voit rien. » Sans
 * rattachement, l'écran le dit au lieu d'ouvrir un atelier vide. Avec un
 * seul, il est retenu d'office ; avec plusieurs, l'utilisateur choisit, et
 * peut revenir sur son choix. Le choix est gardé pour l'onglet
 * (`chosen-org.ts`) : ouvrir un lien ne le redemande pas.
 */
import { type JSX, type ReactNode, useEffect, useMemo, useState } from 'react';
import { Button, StateBanner, SPACE, TEXT, LABEL_STYLE } from '../components/ui/index.js';
import { useI18n } from '../i18n/useI18n.js';
import type { PostgrestConfig } from '../data/postgrest-http.js';
import { SessionIdentityContext, identityOf } from './identity.js';
import type { Membership } from './identity.js';
import { loadMemberships } from './load-memberships.js';
import { readChosenOrg, writeChosenOrg } from './chosen-org.js';
import { MfaGate } from './MfaGate.js';
import { navigateTo } from '../app/useCurrentRoute.js';
import { MEMBERS_ROUTE } from '../app/routes.js';
import type { GoTrueClient } from '@supabase/auth-js';

type Load =
  | { readonly status: 'loading' }
  | { readonly status: 'failed' }
  | { readonly status: 'ready'; readonly memberships: readonly Membership[] };

export function IdentityGate({ client, config, userId, sessionBar, children }: {
  readonly client: GoTrueClient;
  /** La barre de session, avec ce que l'identité y ajoute. */
  readonly sessionBar: (extra: ReactNode) => JSX.Element;
  readonly config: PostgrestConfig;
  readonly userId: string;
  readonly children: ReactNode;
}): JSX.Element {
  const { t } = useI18n();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  // Présélection gardée pour l'onglet : une simple commodité, revalidée
  // ci-dessous contre les rattachements relus en base.
  const [chosen, setChosenState] = useState<string | null>(() => readChosenOrg(userId));
  const setChosen = (orgId: string | null): void => {
    writeChosenOrg(userId, orgId);
    setChosenState(orgId);
  };

  useEffect(() => {
    let live = true;
    setLoad({ status: 'loading' });
    void loadMemberships(config, userId).then(memberships => {
      if (!live) return;
      setLoad(memberships === null ? { status: 'failed' } : { status: 'ready', memberships });
    });
    return () => { live = false; };
  }, [config, userId]);

  const memberships = load.status === 'ready' ? load.memberships : [];
  const only = memberships.length === 1 ? memberships[0] : undefined;
  const current = only ?? memberships.find(m => m.orgId === chosen);
  const identity = useMemo(
    () => (current === undefined ? null : identityOf(userId, current)),
    [current, userId],
  );

  const bare = (content: ReactNode): JSX.Element => <>{sessionBar(null)}{content}</>;
  if (load.status === 'loading') {
    return bare(<p role="status" style={{ padding: SPACE.lg, fontSize: TEXT.small }}>{t('shell.auth.identity.loading')}</p>);
  }
  if (load.status === 'failed') {
    return bare(<div style={{ padding: SPACE.lg }}><StateBanner severity="blocking" message={t('shell.auth.identity.failed')} /></div>);
  }
  if (memberships.length === 0) {
    return bare(<div style={{ padding: SPACE.lg }}><StateBanner severity="warning" message={t('shell.auth.identity.none')} /></div>);
  }

  if (identity === null) {
    return bare(
      <section aria-label={t('shell.auth.identity.choose')} style={{ display: 'grid', gap: SPACE.sm, padding: SPACE.lg, maxWidth: 480 }}>
        <h1 style={{ ...LABEL_STYLE, margin: 0 }}>{t('shell.auth.identity.choose')}</h1>
        {memberships.map(m => (
          <Button key={m.orgId} rank="secondary" onClick={() => { setChosen(m.orgId); }}>
            {t('shell.auth.identity.option', {
              org: m.orgName === '' ? t('shell.auth.identity.unnamed') : m.orgName,
              role: t(`shell.auth.role.${m.role}`),
            })}
          </Button>
        ))}
      </section>,
    );
  }

  return (
    <SessionIdentityContext.Provider value={identity}>
      {sessionBar(identity.actor === 'admin' ? (
        // AUTH.7 — l'entrée des membres, visible même sans aucun site.
        <Button rank="secondary" onClick={() => { navigateTo(MEMBERS_ROUTE.pattern); }}>{t('shell.members.nav')}</Button>
      ) : null)}
      {memberships.length > 1 && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', padding: `0 ${String(SPACE.md)}px` }}>
          <Button rank="secondary" onClick={() => { setChosen(null); }}>{t('shell.auth.identity.switch')}</Button>
        </div>
      )}
      <MfaGate client={client}>{children}</MfaGate>
    </SessionIdentityContext.Provider>
  );
}
