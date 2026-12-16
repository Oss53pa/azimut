/**
 * G5.1 — les paires d'approche de GPOS : fonction `kern`, ajustement de paire
 * (type 2, formats 1 et 2), directement ou derrière une extension (type 9).
 *
 * C'est tout ce que la décision du 16 décembre 2026 retient : les « paires
 * simples ». Seule la chasse compte pour mesurer une ligne ; les décalages de
 * placement ne l'allongent pas et sont ignorés.
 *
 * Règle d'application, celle des moteurs de mise en forme : dans une
 * recherche, la première sous-table qui s'applique à la paire l'emporte ;
 * d'une recherche à l'autre, les ajustements s'additionnent.
 */
import { Reader, requireTable, type FontTables } from './container.js';

const X_ADVANCE = 0x0004;

/** Taille d'un enregistrement de valeur : deux octets par bit posé. */
function valueSize(format: number): number {
  let size = 0;
  for (let bit = 0; bit < 8; bit++) if ((format & (1 << bit)) !== 0) size += 2;
  return size;
}

/** La chasse ajoutée par un enregistrement de valeur. */
function xAdvance(r: Reader, at: number, format: number): number {
  if ((format & X_ADVANCE) === 0) return 0;
  let offset = 0;
  for (let bit = 0; bit < 2; bit++) if ((format & (1 << bit)) !== 0) offset += 2;
  return r.i16(at + offset);
}

function coverageIndex(r: Reader, at: number, glyph: number): number {
  const format = r.u16(at);
  const count = r.u16(at + 2);
  if (format === 1) {
    for (let i = 0; i < count; i++) if (r.u16(at + 4 + i * 2) === glyph) return i;
    return -1;
  }
  if (format === 2) {
    for (let i = 0; i < count; i++) {
      const range = at + 4 + i * 6;
      const start = r.u16(range);
      if (glyph >= start && glyph <= r.u16(range + 2)) return r.u16(range + 4) + glyph - start;
    }
    return -1;
  }
  throw new Error('police : couverture GPOS de format inconnu');
}

function classOf(r: Reader, at: number, glyph: number): number {
  const format = r.u16(at);
  if (format === 1) {
    const start = r.u16(at + 2);
    const count = r.u16(at + 4);
    return glyph >= start && glyph < start + count ? r.u16(at + 6 + (glyph - start) * 2) : 0;
  }
  if (format === 2) {
    const count = r.u16(at + 2);
    for (let i = 0; i < count; i++) {
      const range = at + 4 + i * 6;
      if (glyph >= r.u16(range) && glyph <= r.u16(range + 2)) return r.u16(range + 4);
    }
    return 0;
  }
  throw new Error('police : classes GPOS de format inconnu');
}

/** L'ajustement d'une sous-table pour la paire, ou null si elle ne s'applique pas. */
function pairAdjustment(r: Reader, at: number, first: number, second: number): number | null {
  const format = r.u16(at);
  const covered = coverageIndex(r, at + r.u16(at + 2), first);
  if (covered < 0) return null;
  const vf1 = r.u16(at + 4);
  const vf2 = r.u16(at + 6);
  const s1 = valueSize(vf1);
  const s2 = valueSize(vf2);
  if (format === 1) {
    if (covered >= r.u16(at + 8)) return null;
    const set = at + r.u16(at + 10 + covered * 2);
    const count = r.u16(set);
    const record = 2 + s1 + s2;
    for (let i = 0; i < count; i++) {
      const p = set + 2 + i * record;
      if (r.u16(p) === second) return xAdvance(r, p + 2, vf1) + xAdvance(r, p + 2 + s1, vf2);
    }
    return null;
  }
  if (format === 2) {
    const class1 = classOf(r, at + r.u16(at + 8), first);
    const class2 = classOf(r, at + r.u16(at + 10), second);
    const class1Count = r.u16(at + 12);
    const class2Count = r.u16(at + 14);
    if (class1 >= class1Count || class2 >= class2Count) return null;
    const p = at + 16 + (class1 * class2Count + class2) * (s1 + s2);
    return xAdvance(r, p, vf1) + xAdvance(r, p + s1, vf2);
  }
  throw new Error('police : ajustement de paire de format inconnu');
}

/** Les sous-tables de paires d'une recherche, extensions déroulées. */
function pairSubtables(r: Reader, lookup: number): readonly number[] {
  const type = r.u16(lookup);
  const count = r.u16(lookup + 4);
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const sub = lookup + r.u16(lookup + 6 + i * 2);
    if (type === 2) out.push(sub);
    else if (type === 9 && r.u16(sub + 2) === 2) out.push(sub + r.u32(sub + 4));
  }
  return out;
}

/** Les recherches de la fonction `kern`, toutes écritures confondues, dans l'ordre. */
function kernLookups(r: Reader): readonly number[] {
  const features = r.u16(6);
  const count = r.u16(features);
  const indices = new Set<number>();
  for (let i = 0; i < count; i++) {
    const record = features + 2 + i * 6;
    if (r.tag(record) !== 'kern') continue;
    const feature = features + r.u16(record + 4);
    const n = r.u16(feature + 2);
    for (let j = 0; j < n; j++) indices.add(r.u16(feature + 4 + j * 2));
  }
  return [...indices].sort((a, b) => a - b);
}

/**
 * Les paires d'approche de GPOS entre les glyphes donnés, non nulles, ou null
 * quand la police n'a pas de fonction `kern` en GPOS (la table `kern`
 * historique s'applique alors, comme dans les moteurs de mise en forme).
 */
export function readGposKerning(tables: FontTables, glyphs: readonly number[]): ReadonlyMap<string, number> | null {
  if (!tables.has('GPOS')) return null;
  const r = requireTable(tables, 'GPOS');
  const lookups = kernLookups(r);
  if (lookups.length === 0) return null;
  const list = r.u16(8);
  const subtablesByLookup = lookups.map(i => pairSubtables(r, list + r.u16(list + 2 + i * 2)));
  const pairs = new Map<string, number>();
  for (const first of glyphs) {
    for (const second of glyphs) {
      let total = 0;
      for (const subtables of subtablesByLookup) {
        for (const sub of subtables) {
          const value = pairAdjustment(r, sub, first, second);
          if (value !== null) { total += value; break; }
        }
      }
      if (total !== 0) pairs.set(`${String(first)},${String(second)}`, total);
    }
  }
  return pairs;
}
