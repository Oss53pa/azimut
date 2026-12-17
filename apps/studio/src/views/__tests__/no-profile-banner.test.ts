import { describe, it, expect } from 'vitest';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { refMultilevel } from '@azimut/testkit';
import type { SiteData } from '@azimut/core-model';
import { I18nProvider } from '../../i18n/index.js';
import { SiteDataContext } from '../../context/site-data.js';
import { MessageScheduleView } from '../MessageScheduleView.js';
import { ProofsView } from '../ProofsView.js';
import { ProfilesView } from '../ProfilesView.js';

/**
 * Un site sans profil de déplacement n'est pas une anomalie d'accessibilité.
 * `GRAPH.PROFILE_NOT_ACCESSIBLE` (D2) qualifie un audit lancé sur un profil
 * non accessible : l'écran ne le cite pas, et l'état est un avertissement,
 * comme sur le jalonnement et l'audit de couverture.
 */
const NO_PROFILE: SiteData = { ...refMultilevel, travel_profiles: [] };

function render(view: ReactElement): string {
  return renderToStaticMarkup(createElement(I18nProvider, null,
    createElement(SiteDataContext.Provider, { value: NO_PROFILE }, view)));
}

describe('Site sans profil de déplacement', () => {
  it('le tableau des messages avertit sans citer de code d’anomalie', () => {
    const html = render(createElement(MessageScheduleView, {}));
    expect(html).toContain('ne déclare aucun profil de déplacement');
    expect(html).not.toContain('Déclarer un profil');
    expect(html).not.toContain('GRAPH.PROFILE_NOT_ACCESSIBLE');
    expect(html).not.toContain('role="alert"');
  });

  it('les épreuves avertissent sans citer de code d’anomalie', () => {
    const html = render(createElement(ProofsView, { onNavigate: () => undefined }));
    expect(html).toContain('ne déclare aucun profil de déplacement');
    expect(html).not.toContain('GRAPH.PROFILE_NOT_ACCESSIBLE');
  });

  it('mène à l’écran Profils quand l’écran sait naviguer', () => {
    expect(render(createElement(MessageScheduleView, { onNavigate: () => undefined }))).toContain('Déclarer un profil');
    expect(render(createElement(ProofsView, { onNavigate: () => undefined }))).toContain('Déclarer un profil');
  });

  it('l’écran Profils offre la déclaration, inactive sans base', () => {
    const html = render(createElement(ProfilesView));
    expect(html).toContain('Nouveau profil');
    expect(html).toContain('Types de nœud évités');
    expect(html).toContain('les profils se lisent, ils ne se déclarent pas');
  });
});
