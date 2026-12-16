import { describe, it, expect } from 'vitest';
import { charterHashIdentity, guardCharterFonts } from '../site-charter.js';
import type { ProductionCharter } from '../site-charter.js';
import type { FontAsset } from '../font-embedding.js';

/**
 * T-0.16 — « une police sans licence déclarée ne peut pas être incorporée dans
 * un livrable distribué et lève `FONT.NOT_EMBEDDABLE` ». Les polices d'un
 * livrable sont celles de la charte du site, et chacune désigne son fichier
 * au registre (0104).
 */
const OPEN: FontAsset = {
  id: 'fa-open', family: 'Essai Sans', style: 'normal', weight: 400,
  embeddable: true, licence_kind: 'open', licence_ref: 'SIL OFL 1.1',
};
const UNKNOWN: FontAsset = { ...OPEN, id: 'fa-unknown', family: 'Inconnue', licence_kind: 'unknown' };
const NO_REF: FontAsset = { ...OPEN, id: 'fa-noref', family: 'Achetée', licence_kind: 'purchased', licence_ref: null };

function charter(typefaces: readonly [string, string | null][], assets: readonly FontAsset[]): ProductionCharter {
  return {
    id: 'ch-1', name: 'Charte', label: 'v-printemps', version: 3,
    typefaces: typefaces.map(([key, font]) => ({ id: `tf-${key}`, key, family: key, weight: 400, font_asset_id: font })),
    font_assets: assets,
  };
}

describe('T-0.16 — les polices de la charte dans un livrable', () => {
  it('une police de licence inconnue est refusée en FONT.NOT_EMBEDDABLE', () => {
    const out = guardCharterFonts(charter([['texte', 'fa-unknown']], [UNKNOWN]), 'distributed');
    expect(out.ok).toBe(false);
    if (out.ok) return;
    expect(out.findings).toEqual([expect.objectContaining({
      code: 'FONT.NOT_EMBEDDABLE', severity: 'blocking', entity: { kind: 'font', id: 'fa-unknown' },
    })]);
  });

  it('une police de charte sans fichier au registre est refusée', () => {
    const out = guardCharterFonts(charter([['texte', null], ['titre', 'fa-open']], [OPEN]), 'distributed');
    expect(out.ok ? [] : out.findings.map(f => [f.entity?.id, f.params['reason']]))
      .toEqual([['tf-texte', 'font_asset_missing']]);
  });

  it('une police désignée mais invisible au lecteur est refusée de même', () => {
    const out = guardCharterFonts(charter([['texte', 'fa-ailleurs']], []), 'distributed');
    expect(out.ok).toBe(false);
  });

  it('la borne exige en plus une référence de licence', () => {
    const fonts = charter([['texte', 'fa-noref']], [NO_REF]);
    expect(guardCharterFonts(fonts, 'distributed').ok).toBe(true);
    const kiosk = guardCharterFonts(fonts, 'kiosk_package');
    expect(kiosk.ok ? null : kiosk.findings[0]?.params['reason']).toBe('licence_ref_missing');
  });

  it('une police partagée par deux usages n’est signalée qu’une fois', () => {
    const out = guardCharterFonts(charter([['texte', 'fa-unknown'], ['titre', 'fa-unknown']], [UNKNOWN]), 'distributed');
    expect(out.ok ? 0 : out.findings.length).toBe(1);
  });

  it('l’aperçu écran n’est jamais gardé ; sans charte, rien n’est refusé', () => {
    expect(guardCharterFonts(charter([['texte', 'fa-unknown']], [UNKNOWN]), 'screen_preview').ok).toBe(true);
    expect(guardCharterFonts(null, 'distributed').ok).toBe(true);
    expect(guardCharterFonts(charter([['texte', 'fa-open']], [OPEN]), 'kiosk_package').ok).toBe(true);
  });
});

describe('T-0.16 — l’identité de la charte dans l’empreinte', () => {
  it('prend la version tenue par la base, jamais l’étiquette', () => {
    expect(charterHashIdentity(charter([], []))).toEqual({ ok: true, value: { id: 'ch-1', version: '3' }, warnings: [] });
  });

  it('refuse une version qui n’est pas un entier positif', () => {
    for (const version of [0, -1, 1.5, Number.NaN]) {
      const out = charterHashIdentity({ ...charter([], []), version });
      expect(out.ok ? null : out.findings[0]?.code).toBe('DATA.HASH_INPUT_INVALID');
    }
  });
});
