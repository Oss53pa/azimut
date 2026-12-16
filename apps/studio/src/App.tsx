import { type JSX, useEffect, useMemo, useState } from 'react';
import { TrancheRouter } from './app/TrancheRouter.js';
import { WidthGate } from './app/WidthGate.js';
import { AuthGate } from './auth/AuthGate.js';
import { appAuthClient } from './auth/auth-config.js';
import { I18nProvider } from './i18n/index.js';
import { langFromLocation } from './app/lang.js';
import { forgetFragment, publicEntryOf } from './auth/public-entry.js';
import type { PublicEntry } from './auth/public-entry.js';
import { InvitationScreen } from './auth/InvitationScreen.js';
import { RecoveryScreen } from './auth/RecoveryScreen.js';

/**
 * F15 — `app/` porte la composition des écrans et le routage.
 *
 * Les cinq écrans de la tranche M (partie M) vivent à leurs chemins ; tout
 * autre chemin retombe sur l'atelier existant.
 */
export function App(): JSX.Element {
  // AUTH.3 — construit une fois : changer de client en cours de session
  // perdrait la session.
  const auth = useMemo(() => appAuthClient(), []);
  // AUTH.7 — l'adresse est lue une fois : une invitation ou un lien de
  // réinitialisation passe avant la porte, faute de session. Son fragment est
  // effacé de la barre d'adresse sitôt lu.
  const [entry] = useState<PublicEntry | null>(() =>
    (typeof location === 'undefined' ? null : publicEntryOf(location.pathname, location.hash)));
  useEffect(() => { if (entry !== null) forgetFragment(); }, [entry]);
  // Un lien collé dans l'onglet déjà ouvert ne change que le fragment, sans
  // recharger : l'adresse est alors relue depuis le début.
  useEffect(() => {
    const onHash = (): void => {
      if (publicEntryOf(location.pathname, location.hash) !== null) location.reload();
    };
    window.addEventListener('hashchange', onHash);
    return () => { window.removeEventListener('hashchange', onHash); };
  }, []);
  return (
    <I18nProvider defaultLang={langFromLocation(window.location.search)}>
      {/*
        F5.1 et F5.2 — le cadre prend la hauteur de la fenêtre. L'atelier y
        remplit ce qui reste sous les barres, sa barre d'état toujours en
        vue ; les autres écrans défilent dans le cadre.
      */}
      <div style={{ display: 'flex', flexDirection: 'column', height: '100dvh', overflow: 'auto' }}>
        {entry === null ? (
          <AuthGate client={auth}>
            {/* F12 — après la connexion, l'application de conception seule. */}
            <WidthGate>
              <TrancheRouter />
            </WidthGate>
          </AuthGate>
        ) : <PublicEntryScreen entry={entry} client={auth} />}
      </div>
    </I18nProvider>
  );
}


function PublicEntryScreen({ entry, client }: {
  readonly entry: PublicEntry;
  readonly client: ReturnType<typeof appAuthClient>;
}): JSX.Element {
  if (entry.kind === 'invitation') return <InvitationScreen client={client} token={entry.token} />;
  return <RecoveryScreen client={client} session={entry.kind === 'recovery' ? entry : null} />;
}
