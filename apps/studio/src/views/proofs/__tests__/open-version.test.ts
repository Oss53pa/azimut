import { describe, it, expect } from 'vitest';
import { refMultilevel } from '@azimut/testkit';
import { hasOpenVersion, openSupportVersionCommand, type SiteData, type SupportVersion } from '@azimut/core-model';

const support = (() => {
  const first = refMultilevel.supports[0];
  if (first === undefined) throw new Error('le site de référence n’a pas de support');
  return first;
})();
const ENV = { newId: () => 'sv-new', timestamp: '2026-12-15T10:00:00.000Z' };

function version(state: SupportVersion['state'], n: number): SupportVersion {
  return {
    id: `sv-${String(n)}`, org_id: support.org_id, support_id: support.id,
    version: n, state, created_at: '2026-12-01T00:00:00.000Z',
  };
}

const withVersions = (versions: readonly SupportVersion[]): SiteData => ({ ...refMultilevel, support_versions: versions });

describe('T-2.14 — ouvrir une version brouillon (D9.1, 0094)', () => {
  it('sans version ouverte : une création de brouillon, sans numéro, que la base attribue', () => {
    const out = openSupportVersionCommand(withVersions([version('approved', 1)]), support.id, ENV);
    if (!out.ok) throw new Error('attendu accepté');
    expect(out.value.table).toBe('support_version');
    expect(out.value.operation).toBe('create');
    expect(out.value.after).toEqual({ id: 'sv-new', org_id: support.org_id, support_id: support.id, state: 'draft' });
  });

  it('un brouillon ou une version en revue en interdit une autre', () => {
    for (const state of ['draft', 'in_review'] as const) {
      const site = withVersions([version(state, 1)]);
      expect(hasOpenVersion(site, support.id)).toBe(true);
      const out = openSupportVersionCommand(site, support.id, ENV);
      expect(out.ok).toBe(false);
      expect(out.notices.map(n => n.key)).toEqual(['shell.form.version.already_open']);
    }
  });

  it('un support inconnu est refusé', () => {
    const out = openSupportVersionCommand(withVersions([]), 'inconnu', ENV);
    expect(out.ok).toBe(false);
    expect(out.notices.map(n => n.key)).toEqual(['shell.form.version.support.unknown']);
  });
});
