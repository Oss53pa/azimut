import { type JSX, type ReactNode, useEffect, useState } from 'react';
import { useI18n } from '../i18n/useI18n.js';
import { PublicPage } from '../auth/PublicPage.js';
import { Note } from './templates/index.js';
import { MIN_DESIGN_WIDTH_PX, isTooNarrow } from './workstation.js';

/** La largeur de la fenêtre, suivie ; hors navigateur, la largeur minimale. */
function useWindowWidth(): number {
  const read = (): number => (typeof window === 'undefined' ? MIN_DESIGN_WIDTH_PX : window.innerWidth);
  const [width, setWidth] = useState(read);
  useEffect(() => {
    const onResize = (): void => { setWidth(read()); };
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('resize', onResize); };
  }, []);
  return width;
}

/**
 * F12 — sous la largeur minimale, un message dit la contrainte au lieu
 * d'offrir une version dégradée inutilisable. L'application reste montée,
 * seulement masquée : rétrécir la fenêtre un instant ne perd rien du travail
 * en cours. Les pages publiques (invitation, nouvelle phrase de passe,
 * connexion) ne passent pas par ici et restent utilisables partout.
 *
 * `width` : imposée par les tests ; sinon, celle de la fenêtre.
 */
export function WidthGate({ children, width }: {
  readonly children: ReactNode;
  readonly width?: number | undefined;
}): JSX.Element {
  const windowWidth = useWindowWidth();
  const current = width ?? windowWidth;
  const narrow = isTooNarrow(current);
  return (
    <>
      {narrow && <NarrowNotice width={current} />}
      <div style={{ display: narrow ? 'none' : 'contents' }} aria-hidden={narrow ? true : undefined}>
        {children}
      </div>
    </>
  );
}

function NarrowNotice({ width }: { readonly width: number }): JSX.Element {
  const { t } = useI18n();
  const min = String(MIN_DESIGN_WIDTH_PX);
  return (
    <PublicPage title={t('shell.narrow.title')} intro={t('shell.narrow.intro', { min })}>
      <Note>{t('shell.narrow.current', { width: String(Math.round(width)), min })}</Note>
    </PublicPage>
  );
}
