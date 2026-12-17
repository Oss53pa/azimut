import { describe, it, expect } from 'vitest';
import { refMultilevel } from '@azimut/testkit/sites';
import {
  inverseCommand, updateProfileCommand, withdrawProfileCommand, type ProfileEdit, type TravelProfile,
} from '@azimut/core-model';

const PROFILE: TravelProfile = {
  id: 'tp-1', org_id: refMultilevel.site.org_id, site_id: refMultilevel.site.id,
  key: 'evacuation', name: 'Évacuation', excluded_edge_kinds: ['elevator'],
  require_accessible: false, honor_hours: false,
};
const SAME: ProfileEdit = { name: 'Évacuation', excludedKinds: ['elevator'], requireAccessible: false, honorHours: false };
const T = '2026-12-17T00:00:00.000Z';

describe('T-1.9 — modifier un profil', () => {
  it('écrit avant et après, sans le code ni l’identité', () => {
    const out = updateProfileCommand(PROFILE, { ...SAME, name: ' Évacuation incendie ', excludedKinds: ['escalator', 'elevator'] }, T);
    if (!out.ok) throw new Error(out.notices.map(n => n.key).join(', '));
    expect(out.value.operation).toBe('update');
    expect(out.value.module).toBe('03-parcours');
    expect(out.value.before).toEqual({
      name: 'Évacuation', excluded_edge_kinds: '["elevator"]', require_accessible: false, honor_hours: false,
    });
    expect(out.value.after).toEqual({
      name: 'Évacuation incendie', excluded_edge_kinds: '["elevator","escalator"]', require_accessible: false, honor_hours: false,
    });
    expect(out.value.after).not.toHaveProperty('key');
  });

  it('ne part pas quand rien ne change, et le dit', () => {
    const out = updateProfileCommand(PROFILE, { ...SAME, name: ' Évacuation', excludedKinds: ['elevator', 'elevator'] }, T);
    expect(out.ok).toBe(false);
    expect(out.notices.map(n => [n.key, n.severity])).toEqual([['shell.form.profile.unchanged', 'warning']]);
  });

  it('refuse un nom vide ou multiligne, une nature inconnue', () => {
    const keys = (edit: ProfileEdit): readonly string[] => updateProfileCommand(PROFILE, edit, T).notices.map(n => n.key);
    expect(keys({ ...SAME, name: ' ' })).toEqual(['shell.form.profile.name.required']);
    expect(keys({ ...SAME, name: 'a\nb' })).toEqual(['shell.form.profile.single_line']);
    expect(keys({ ...SAME, excludedKinds: ['lift'] })).toEqual(['shell.form.profile.kind.unknown']);
  });
});

describe('T-1.9 — retirer un profil', () => {
  it('supprime la ligne, et l’inverse la recrée à l’identique', () => {
    const out = withdrawProfileCommand(PROFILE, T);
    if (!out.ok) throw new Error('refusé');
    expect(out.value.operation).toBe('delete');
    expect(out.value.after).toBeNull();
    expect(out.value.before).toEqual({
      id: 'tp-1', org_id: PROFILE.org_id, site_id: PROFILE.site_id, key: 'evacuation', name: 'Évacuation',
      excluded_edge_kinds: '["elevator"]', require_accessible: false, honor_hours: false,
    });
    const back = inverseCommand(out.value, T);
    expect(back.operation).toBe('create');
    expect(back.after).toEqual(out.value.before);
  });
});
