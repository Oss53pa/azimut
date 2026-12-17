import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { refMultilevel } from '@azimut/testkit';
import type { TravelProfile } from '@azimut/core-model';
import { I18nProvider } from '../../i18n/index.js';
import { SiteDataContext } from '../../context/site-data.js';
import { ProfileForm } from '../profiles/ProfileForm.js';

function firstProfile(): TravelProfile {
  const [p] = refMultilevel.travel_profiles;
  if (p === undefined) throw new Error('jeu sans profil');
  return p;
}
const first = firstProfile();

function render(profile: TravelProfile | null): string {
  return renderToStaticMarkup(createElement(I18nProvider, null,
    createElement(SiteDataContext.Provider, { value: refMultilevel },
      createElement(ProfileForm, { profile, selected: first, onEdit: () => undefined, onNew: () => undefined }))));
}

describe('T-1.9 — formulaire d’un profil', () => {
  it('en déclaration, propose de passer à la modification du profil sélectionné', () => {
    const html = render(null);
    expect(html).toContain('Nouveau profil');
    expect(html).toContain(`Modifier « ${first.key} »`);
    expect(html).toContain('Déclarer le profil');
    expect(html).not.toContain('Retirer le profil');
  });

  it('en modification, montre le code figé, le nom saisi et le retrait', () => {
    const html = render(first);
    expect(html).toContain(`Modifier « ${first.key} »`);
    expect(html).toContain('Le code ne change pas');
    expect(html).toMatch(new RegExp(`disabled=""[^>]*value="${first.key}"`));
    expect(html).toContain(`value="${first.name}"`);
    expect(html).toContain('Enregistrer les modifications');
    expect(html).toContain('Retirer le profil');
  });
});
