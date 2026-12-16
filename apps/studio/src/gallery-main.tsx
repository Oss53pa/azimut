import './security/zod-sans-compilation';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nProvider } from './i18n/index.js';
import { Gallery } from './app/gallery/Gallery.js';
import '@azimut/design-tokens/studio-theme.css';
import './theme.css';
import './components/ui/states.css';

/**
 * T-0.13 — point d'entrée de la galerie de F6. Construit seulement quand
 * `AZIMUT_GALERIE=1` (vite.config.ts) : la suite de bout en bout l'emploie,
 * le livrable ne le porte pas. La langue vient de `?lang=`, français par défaut.
 */
const lang = new URLSearchParams(window.location.search).get('lang') === 'en' ? 'en' : 'fr';
document.documentElement.lang = lang;

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <I18nProvider defaultLang={lang}>
        <Gallery />
      </I18nProvider>
    </StrictMode>,
  );
}
