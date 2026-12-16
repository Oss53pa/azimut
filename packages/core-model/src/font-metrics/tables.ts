/**
 * G5.1 — les tables de mesure : head, hhea, OS/2, maxp, cmap, hmtx, kern.
 *
 * Chaque lecture est bornée par `Reader`, qui lève hors du tampon : une
 * police tronquée ou forgée échoue, elle ne lit pas au-delà de sa table.
 */
import { Reader, requireTable, type FontTables } from './container.js';

export type VerticalMetrics = {
  readonly units_per_em: number;
  readonly ascender: number;
  readonly descender: number;
  readonly line_gap: number;
  readonly x_height: number | null;
  readonly cap_height: number | null;
};

export function readVerticalMetrics(tables: FontTables): VerticalMetrics {
  const head = requireTable(tables, 'head');
  const hhea = requireTable(tables, 'hhea');
  const unitsPerEm = head.u16(18);
  if (unitsPerEm < 16 || unitsPerEm > 16384) throw new Error('police : unitsPerEm hors bornes');
  let xHeight: number | null = null;
  let capHeight: number | null = null;
  if (tables.has('OS/2')) {
    const os2 = requireTable(tables, 'OS/2');
    if (os2.u16(0) >= 2 && os2.length >= 90) {
      xHeight = os2.i16(86);
      capHeight = os2.i16(88);
    }
  }
  return {
    units_per_em: unitsPerEm,
    ascender: hhea.i16(4),
    descender: hhea.i16(6),
    line_gap: hhea.i16(8),
    x_height: xHeight,
    cap_height: capHeight,
  };
}

export function readGlyphCount(tables: FontTables): number {
  return requireTable(tables, 'maxp').u16(4);
}

/** Les chasses, une par glyphe, en unités de la police. */
export function readAdvances(tables: FontTables, glyphCount: number): readonly number[] {
  const numberOfHMetrics = requireTable(tables, 'hhea').u16(34);
  if (numberOfHMetrics === 0 || numberOfHMetrics > glyphCount) throw new Error('police : numberOfHMetrics incohérent');
  const hmtx = requireTable(tables, 'hmtx');
  const transformed = tables.get('hmtx')?.transformed === true;
  // Transformée (WOFF2 §5.4) : un octet d'options, puis les chasses seules.
  const start = transformed ? 1 : 0;
  const stride = transformed ? 2 : 4;
  const advances: number[] = [];
  for (let g = 0; g < numberOfHMetrics; g++) advances.push(hmtx.u16(start + g * stride));
  const last = advances[numberOfHMetrics - 1] ?? 0;
  for (let g = numberOfHMetrics; g < glyphCount; g++) advances.push(last);
  return advances;
}

const MAX_MAPPED = 0x10000;

function cmapFormat4(r: Reader, at: number, out: Map<number, number>): void {
  const segCount = r.u16(at + 6) / 2;
  const ends = at + 14;
  const starts = ends + segCount * 2 + 2;
  const deltas = starts + segCount * 2;
  const rangeOffsets = deltas + segCount * 2;
  for (let s = 0; s < segCount; s++) {
    const end = r.u16(ends + s * 2);
    const start = r.u16(starts + s * 2);
    const delta = r.u16(deltas + s * 2);
    const rangeOffsetAt = rangeOffsets + s * 2;
    const rangeOffset = r.u16(rangeOffsetAt);
    for (let c = start; c <= end && c !== 0xffff; c++) {
      let g: number;
      if (rangeOffset === 0) {
        g = (c + delta) & 0xffff;
      } else {
        g = r.u16(rangeOffsetAt + rangeOffset + (c - start) * 2);
        if (g !== 0) g = (g + delta) & 0xffff;
      }
      if (g !== 0) out.set(c, g);
      if (out.size > MAX_MAPPED) throw new Error('police : cmap trop grande');
    }
  }
}

function cmapFormat12(r: Reader, at: number, out: Map<number, number>): void {
  const groups = r.u32(at + 12);
  for (let i = 0; i < groups; i++) {
    const g = at + 16 + i * 12;
    const start = r.u32(g);
    const end = r.u32(g + 4);
    const glyph = r.u32(g + 8);
    if (end < start || end - start > MAX_MAPPED) throw new Error('police : groupe cmap incohérent');
    for (let c = start; c <= end; c++) {
      out.set(c, glyph + (c - start));
      if (out.size > MAX_MAPPED) throw new Error('police : cmap trop grande');
    }
  }
}

/**
 * Le passage caractère → glyphe. Préfère la table complète Unicode (format
 * 12), sinon le plan de base (format 4). Les glyphes hors police sont omis.
 */
export function readCharacterMap(tables: FontTables, glyphCount: number): ReadonlyMap<number, number> {
  const r = requireTable(tables, 'cmap');
  const count = r.u16(2);
  let best: { at: number; format: number; rank: number } | null = null;
  for (let i = 0; i < count; i++) {
    const record = 4 + i * 8;
    const platform = r.u16(record);
    const encoding = r.u16(record + 2);
    const at = r.u32(record + 4);
    const format = r.u16(at);
    const unicode = platform === 0 || (platform === 3 && (encoding === 1 || encoding === 10));
    if (!unicode || (format !== 4 && format !== 12)) continue;
    const rank = format === 12 ? 2 : 1;
    if (best === null || rank > best.rank) best = { at, format, rank };
  }
  if (best === null) throw new Error('police : aucune cmap Unicode lisible');
  const out = new Map<number, number>();
  if (best.format === 12) cmapFormat12(r, best.at, out);
  else cmapFormat4(r, best.at, out);
  for (const [c, g] of out) if (g >= glyphCount) out.delete(c);
  return out;
}

/** Les paires de la table `kern` historique, format 0, horizontales. */
export function readLegacyKerning(tables: FontTables): ReadonlyMap<string, number> {
  const pairs = new Map<string, number>();
  if (!tables.has('kern')) return pairs;
  const r = requireTable(tables, 'kern');
  if (r.u16(0) !== 0) throw new Error('police : table kern d’Apple non lue');
  const nTables = r.u16(2);
  let at = 4;
  for (let t = 0; t < nTables; t++) {
    const length = r.u16(at + 2);
    const coverage = r.u16(at + 4);
    const horizontal = (coverage & 1) === 1;
    const plain = (coverage & 0x06) === 0;
    if (coverage >> 8 === 0 && horizontal && plain) {
      const n = r.u16(at + 6);
      for (let i = 0; i < n; i++) {
        const p = at + 14 + i * 6;
        const key = `${String(r.u16(p))},${String(r.u16(p + 2))}`;
        const override = (coverage & 0x08) !== 0;
        pairs.set(key, (override ? 0 : pairs.get(key) ?? 0) + r.i16(p + 4));
      }
    }
    if (length < 6) throw new Error('police : sous-table kern mal formée');
    at += length;
  }
  return pairs;
}
