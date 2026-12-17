import { describe, it, expect } from 'vitest';
import { refMultilevel } from '@azimut/testkit/sites';
import { NODE_KINDS, declareProfileCommand, type ProfileDraft, type SiteData } from '@azimut/core-model';

const EMPTY: SiteData = { ...refMultilevel, travel_profiles: [] };
const DRAFT: ProfileDraft = {
  key: ' poussette ', name: ' Visiteur avec poussette ',
  excludedKinds: ['stair', 'escalator', 'stair'], requireAccessible: true, honorHours: false,
};
const ENV = { newId: () => 'tp-new', timestamp: '2026-12-17T00:00:00.000Z' };

const refusals = (site: SiteData, draft: ProfileDraft): readonly string[] => {
  const out = declareProfileCommand(site, draft, ENV);
  return out.ok ? [] : [...out.findings.map(f => f.code), ...out.notices.map(n => n.key)];
};

describe('T-1.9 — déclarer un profil de parcours', () => {
  it('écrit une ligne de travel_profile du module 03, clé et nom sans espaces de bord', () => {
    const out = declareProfileCommand(EMPTY, DRAFT, ENV);
    if (!out.ok) throw new Error(out.notices.map(n => n.key).join(', '));
    expect(out.value.module).toBe('03-parcours');
    expect(out.value.table).toBe('travel_profile');
    expect(out.value.operation).toBe('create');
    expect(out.value.after).toEqual({
      id: 'tp-new', org_id: EMPTY.site.org_id, site_id: EMPTY.site.id,
      key: 'poussette', name: 'Visiteur avec poussette',
      excluded_edge_kinds: '["stair","escalator"]',
      require_accessible: true, honor_hours: false,
    });
  });

  it('écrit les natures exclues dans l’ordre de A5.3, quel que soit l’ordre coché', () => {
    const a = declareProfileCommand(EMPTY, { ...DRAFT, excludedKinds: ['escalator', 'elevator'] }, ENV);
    const b = declareProfileCommand(EMPTY, { ...DRAFT, excludedKinds: ['elevator', 'escalator'] }, ENV);
    if (!a.ok || !b.ok) throw new Error('refusé');
    expect(a.value.after?.['excluded_edge_kinds']).toBe('["elevator","escalator"]');
    expect(b.value.after).toEqual(a.value.after);
  });

  it('admet un profil sans contrainte', () => {
    expect(refusals(EMPTY, { key: 'standard', name: 'Visiteur', excludedKinds: [], requireAccessible: false, honorHours: false })).toEqual([]);
  });

  it('refuse clé et nom vides, ensemble', () => {
    expect(refusals(EMPTY, { ...DRAFT, key: '  ', name: '' })).toEqual([
      'shell.form.profile.key.required', 'shell.form.profile.name.required',
    ]);
  });

  it('refuse une clé déjà prise sur le site', () => {
    const taken = refMultilevel.travel_profiles[0]?.key;
    if (taken === undefined) throw new Error('jeu sans profil');
    expect(refusals(refMultilevel, { ...DRAFT, key: ` ${taken}` })).toEqual(['shell.form.profile.key.taken']);
  });

  it('refuse une fin de ligne ou une tabulation au milieu', () => {
    expect(refusals(EMPTY, { ...DRAFT, name: 'Visiteur\npoussette' })).toEqual(['shell.form.profile.single_line']);
    expect(refusals(EMPTY, { ...DRAFT, key: 'a\tb' })).toEqual(['shell.form.profile.single_line']);
  });

  it('refuse une nature qui n’est pas un type de nœud', () => {
    expect(refusals(EMPTY, { ...DRAFT, excludedKinds: ['lift'] })).toEqual(['shell.form.profile.kind.unknown']);
  });

  it('connaît les onze types de nœud de A5.3', () => {
    expect(NODE_KINDS).toHaveLength(11);
  });
});
