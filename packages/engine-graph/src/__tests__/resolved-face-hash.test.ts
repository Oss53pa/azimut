import { describe, it, expect } from 'vitest';
import type { BoundRulesPacks, FaceTemplate, SiteData } from '@azimut/core-model';
import { refMultilevel } from '@azimut/testkit';
import { composeFace } from '../compose-face.js';
import { resolvedFaceHash } from '../resolved-face-hash.js';
import type { ResolvedFace } from '../resolve-face.js';

/**
 * T-2.14 — l'empreinte d'une face composée, telle que l'émission d'une
 * épreuve la fige. Chaque élément de T-2.14a §3.1 lu dans les données la fait
 * varier ; ce qui n'y entre pas la laisse inchangée.
 */
const PACKS: BoundRulesPacks = { base: { key: 'rp-test', version: '1.0.0' } };
const SUPPORT = 'sup-001';

function template(site: SiteData = refMultilevel): FaceTemplate {
  const found = site.face_templates.find(t => t.id === 'ftpl-dir-front');
  if (found === undefined) throw new Error('gabarit absent du site de référence');
  return found;
}

function compose(site: SiteData = refMultilevel, tpl: FaceTemplate = template(site)): ResolvedFace {
  const profile = site.travel_profiles.find(p => p.key === 'standard');
  if (profile === undefined) throw new Error('profil absent');
  const out = composeFace({
    site: { ...site, face_templates: [tpl] }, template: tpl, profile,
    supportId: SUPPORT, nodeId: 'n-ml-hall', generated_at: '2026-12-15T00:00:00.000Z',
  });
  if (!out.ok) throw new Error(out.findings.map(f => f.code).join(','));
  return out.value;
}

function hash(
  site: SiteData = refMultilevel,
  tpl: FaceTemplate = template(site),
  overrides: Partial<{ rules_packs: BoundRulesPacks; width_mm: number }> = {},
): string {
  const out = resolvedFaceHash(compose(site, tpl), tpl, {
    site, supportId: SUPPORT, rules_packs: overrides.rules_packs ?? PACKS,
    width_mm: overrides.width_mm ?? 600, height_mm: 400,
  });
  if (!out.ok) throw new Error(out.findings.map(f => f.code).join(','));
  return out.value;
}

describe('T-2.14 — empreinte d’une face composée', () => {
  it('est stable d’une composition à l’autre (INV-4)', () => {
    expect(hash()).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(hash()).toBe(hash());
  });

  it('ne dépend pas de l’horodatage de composition', () => {
    const tpl = template();
    const profile = refMultilevel.travel_profiles.find(p => p.key === 'standard');
    if (profile === undefined) throw new Error('profil absent');
    const later = composeFace({
      site: { ...refMultilevel, face_templates: [tpl] }, template: tpl, profile,
      supportId: SUPPORT, nodeId: 'n-ml-hall', generated_at: '2027-01-01T00:00:00.000Z',
    });
    if (!later.ok) throw new Error('composition refusée');
    const out = resolvedFaceHash(later.value, tpl, {
      site: refMultilevel, supportId: SUPPORT, rules_packs: PACKS, width_mm: 600, height_mm: 400,
    });
    expect(out.ok && out.value).toBe(hash());
  });

  it('change avec le gabarit : sa version est son empreinte', () => {
    expect(hash(refMultilevel, { ...template(), name: 'Directionnel modifié' })).not.toBe(hash());
  });

  it('change avec les dimensions calculées', () => {
    expect(hash(refMultilevel, template(), { width_mm: 800 })).not.toBe(hash());
  });

  it('change avec les paquets de règles rattachés', () => {
    expect(hash(refMultilevel, template(), { rules_packs: { base: { key: 'rp-test', version: '1.0.1' } } }))
      .not.toBe(hash());
  });

  it('prend les langues de la face quand elle en déclare, sinon celles du site', () => {
    const withFace = (langs: readonly string[]): SiteData => ({
      ...refMultilevel,
      support_faces: [{ id: 'sf-1', org_id: refMultilevel.organization.id, support_id: SUPPORT,
        face_index: 0, langs }],
    });
    expect(hash(withFace(['fr']))).not.toBe(hash());
    expect(hash(withFace([]))).toBe(hash());
    expect(hash(withFace(['en', 'fr']))).toBe(hash());
  });

  it('refuse sans paquet de règles rattaché', () => {
    const out = resolvedFaceHash(compose(), template(), {
      site: refMultilevel, supportId: SUPPORT, rules_packs: {}, width_mm: 600, height_mm: 400,
    });
    expect(out.ok).toBe(false);
    if (out.ok) return;
    expect(out.findings[0]?.code).toBe('RULES.PACK_NOT_BOUND');
  });
});

describe('T-0.16 — la charte du site entre par la version que la base tient', () => {
  const charter = (version: number, label = 'printemps') => ({
    id: 'charte-1', name: 'Charte', label, version, typefaces: [], font_assets: [],
  });

  it('une version de charte nouvelle change l’empreinte : la face devient périmée', () => {
    const v1 = hash({ ...refMultilevel, charter: charter(1) });
    expect(v1).not.toBe(hash());
    expect(hash({ ...refMultilevel, charter: charter(2) })).not.toBe(v1);
  });

  it('l’étiquette saisie n’y entre pas', () => {
    expect(hash({ ...refMultilevel, charter: charter(1, 'automne') }))
      .toBe(hash({ ...refMultilevel, charter: charter(1) }));
  });

  it('sans charte, l’empreinte est celle d’avant', () => {
    expect(hash({ ...refMultilevel, charter: null })).toBe(hash());
  });

  it('une version qui n’en est pas une est refusée, sans exception', () => {
    expect(() => hash({ ...refMultilevel, charter: charter(0) })).toThrow('DATA.HASH_INPUT_INVALID');
  });
});
