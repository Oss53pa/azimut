import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  extractFontMetrics, fontMeasurer, fontMetricsHash, measureText,
} from '../font-metrics/index.js';
import { readFontTables } from '../font-metrics/container.js';

/**
 * G5.1 — le lecteur de polices et la mesure depuis la table.
 *
 * Les polices éprouvées sont celles du dépôt (licence SIL OFL, textes dans
 * `design-tokens/src/fonts`). La concordance avec un rendu de référence est
 * éprouvée à part, dans un navigateur : `tests/e2e/g5-1-mesure-reference`.
 */
const FONTS = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../tests/fixtures/fonts');
const decompress = (x: Uint8Array): Uint8Array => new Uint8Array(brotliDecompressSync(x));
const font = (name: string): Uint8Array => new Uint8Array(readFileSync(resolve(FONTS, `${name}.woff2`)));

const PLEX = font('ibm-plex-mono-latin-400');
const HOTEL = font('grand-hotel-latin');

/** Une police OpenType nue, rebâtie depuis les tables lues, pour éprouver l'autre conteneur. */
function sfntFrom(bytes: Uint8Array, tags: readonly string[]): Uint8Array {
  const tables = readFontTables(bytes, decompress);
  const chosen = tags.map(tag => {
    const table = tables.get(tag);
    if (table === undefined || table.transformed) throw new Error(`table ${tag} inutilisable`);
    return { tag, data: table.data };
  });
  const headerSize = 12 + 16 * chosen.length;
  let size = headerSize;
  const offsets = chosen.map(t => { const at = size; size += Math.ceil(t.data.byteLength / 4) * 4; return at; });
  const out = new Uint8Array(size);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x00010000);
  view.setUint16(4, chosen.length);
  chosen.forEach((t, i) => {
    const record = 12 + 16 * i;
    for (let c = 0; c < 4; c++) out[record + c] = t.tag.charCodeAt(c);
    view.setUint32(record + 8, offsets[i] ?? 0);
    view.setUint32(record + 12, t.data.byteLength);
    out.set(t.data, offsets[i] ?? 0);
  });
  return out;
}

describe('G5.1 — extraction de la table de métriques', () => {
  it('lit une police à chasse fixe : chaque caractère a la même chasse, sans paire', () => {
    const table = extractFontMetrics(PLEX, decompress);
    expect(table.units_per_em).toBe(1000);
    // Seuls le caractère nul et les diacritiques combinants (U+0300–036F) n'avancent pas.
    const spacing = table.advances.filter(([cp]) => cp !== 0 && (cp < 0x300 || cp > 0x36f));
    expect(new Set(spacing.map(([, w]) => w))).toEqual(new Set([600]));
    expect(table.kerning).toEqual([]);
    expect(table.x_height).toBeGreaterThan(0);
    expect(table.cap_height).toBeGreaterThan(table.x_height ?? 0);
    expect(table.descender).toBeLessThan(0);
  });

  it('lit les paires d’approche de GPOS', () => {
    const table = extractFontMetrics(HOTEL, decompress);
    expect(table.units_per_em).toBe(2048);
    expect(table.kerning.length).toBeGreaterThan(0);
    expect(table.kerning.every(([, , v]) => v !== 0)).toBe(true);
  });

  it('couvre le français et l’anglais, accents compris', () => {
    const covered = new Set(extractFontMetrics(PLEX, decompress).advances.map(([cp]) => String.fromCodePoint(cp)));
    for (const char of 'AaÉéèêëàâçîïôöùûüÿœŒæÆ') expect(covered.has(char)).toBe(true);
  });

  it('rend la même table depuis OpenType nu, à l’empreinte de la source près', () => {
    const plain = sfntFrom(PLEX, ['head', 'hhea', 'maxp', 'OS/2', 'cmap', 'hmtx', 'GPOS']);
    const { source_hash: a, ...fromWoff2 } = extractFontMetrics(PLEX, decompress);
    const { source_hash: b, ...fromSfnt } = extractFontMetrics(plain, decompress);
    expect(fromSfnt).toEqual(fromWoff2);
    expect(a).not.toBe(b);
  });

  it('refuse une police variable : sa chasse dépend d’une instance que la table ne porte pas', () => {
    expect(() => extractFontMetrics(font('dosis-latin'), decompress)).toThrow('police variable');
  });

  it('refuse WOFF 1, une signature inconnue, une police tronquée', () => {
    const woff1 = new Uint8Array(PLEX);
    woff1.set([0x77, 0x4f, 0x46, 0x46]);
    expect(() => extractFontMetrics(woff1, decompress)).toThrow('WOFF 1');
    expect(() => extractFontMetrics(new Uint8Array(64), decompress)).toThrow('signature inconnue');
    expect(() => extractFontMetrics(PLEX.subarray(0, 40), decompress)).toThrow();
    const plain = sfntFrom(PLEX, ['head', 'hhea', 'maxp', 'cmap', 'hmtx']);
    expect(() => extractFontMetrics(plain.subarray(0, plain.byteLength - 200), decompress)).toThrow();
  });

  it('refuse une police sans table requise', () => {
    expect(() => extractFontMetrics(sfntFrom(PLEX, ['head', 'hhea', 'maxp', 'hmtx']), decompress))
      .toThrow('table cmap absente');
  });
});

describe('G5.1 — empreinte : une autre version de la police change la table', () => {
  it('deux extractions de la même police sont identiques octet pour octet', () => {
    const a = extractFontMetrics(PLEX, decompress);
    const b = extractFontMetrics(new Uint8Array(PLEX), decompress);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(fontMetricsHash(a)).toBe(fontMetricsHash(b));
    expect(fontMetricsHash(a)).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  it('un octet changé dans la police change l’empreinte de la table', () => {
    const plain = sfntFrom(PLEX, ['head', 'hhea', 'maxp', 'cmap', 'hmtx']);
    const altered = new Uint8Array(plain);
    altered[altered.byteLength - 1] = (altered[altered.byteLength - 1] ?? 0) ^ 1;
    expect(fontMetricsHash(extractFontMetrics(altered, decompress)))
      .not.toBe(fontMetricsHash(extractFontMetrics(plain, decompress)));
  });
});

describe('G5.1 — mesure depuis la table seule', () => {
  const plex = fontMeasurer(extractFontMetrics(PLEX, decompress));
  const hotel = fontMeasurer(extractFontMetrics(HOTEL, decompress));

  it('additionne les chasses, à l’échelle du corps', () => {
    expect(measureText(plex, 'Toilettes', 10)).toEqual({ width: 54, missing: [] });
  });

  it('ajoute les paires d’approche', () => {
    const [first, second, value] = hotel.table.kerning[0] ?? [0, 0, 0];
    const pair = String.fromCodePoint(first, second);
    const apart = measureText(hotel, String.fromCodePoint(first), 2048).width
      + measureText(hotel, String.fromCodePoint(second), 2048).width;
    expect(measureText(hotel, pair, 2048).width).toBe(apart + value);
  });

  it('mesure la forme composée comme la forme précomposée', () => {
    expect(measureText(hotel, 'été', 12)).toEqual(measureText(hotel, 'été', 12));
  });

  it('rend les caractères non couverts au lieu de leur inventer une largeur', () => {
    expect(measureText(plex, 'A→B→C', 10)).toEqual({ width: 18, missing: ['→'] });
  });
});
