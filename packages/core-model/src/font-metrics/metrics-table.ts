/**
 * G5.1 — la table de métriques d'une police, et la mesure du texte.
 *
 * 1. À la construction, les métriques sont extraites en table : unités par
 *    cadratin, jambages, hauteur d'x, hauteur de capitale, chasse de chaque
 *    caractère couvert, paires d'approche.
 * 2. La table porte l'empreinte de la police dont elle vient et sa propre
 *    empreinte : une autre version de la police change les deux.
 * 3. La mesure se fait exclusivement depuis cette table, jamais par les
 *    fonctions de mesure d'un navigateur, dont le résultat varie d'un moteur,
 *    d'une version et d'un système à l'autre (INV-4).
 *
 * Ce que la mesure retient, et donc ce que le rendu doit tenir : la chasse et
 * les paires d'approche, sans ligature ni substitution contextuelle. Un rendu
 * qui appliquerait des ligatures ne mesurerait plus la même ligne. Les polices
 * variables sont refusées : seule une instance statique se mesure ici.
 */
import { empreinte } from '../empreinte.js';
import { sha256Binary } from '../hash.js';
import { readFontTables, type Decompress } from './container.js';
import { readGposKerning } from './gpos.js';
import {
  readAdvances, readCharacterMap, readGlyphCount, readLegacyKerning, readVerticalMetrics,
} from './tables.js';

export const FONT_METRICS_FORMAT = 1;

export type FontMetricsTable = {
  readonly format: typeof FONT_METRICS_FORMAT;
  /** Empreinte des octets de la police : la version exacte dont la table vient. */
  readonly source_hash: string;
  readonly units_per_em: number;
  readonly ascender: number;
  readonly descender: number;
  readonly line_gap: number;
  readonly x_height: number | null;
  readonly cap_height: number | null;
  /** [point de code, chasse], par point de code croissant. */
  readonly advances: readonly (readonly [number, number])[];
  /** [premier, second, ajustement], non nuls, par paire croissante. */
  readonly kerning: readonly (readonly [number, number, number])[];
};

/** Extrait la table de métriques d'une police (OpenType nu ou WOFF2). */
export function extractFontMetrics(bytes: Uint8Array, decompress: Decompress): FontMetricsTable {
  const tables = readFontTables(bytes, decompress);
  // Une police variable change de chasse selon son instance (HVAR, gvar),
  // tables que ce lecteur ne lit pas : la mesurer à son instance par défaut
  // serait juste seulement si le rendu l'imposait. Une instance statique est
  // exigée plutôt qu'une mesure qui pourrait être fausse.
  if (tables.has('fvar')) throw new Error('police variable : fournir une instance statique');
  const vertical = readVerticalMetrics(tables);
  const glyphCount = readGlyphCount(tables);
  const advancesByGlyph = readAdvances(tables, glyphCount);
  const cmap = readCharacterMap(tables, glyphCount);

  const codepoints = [...cmap.keys()].sort((a, b) => a - b);
  const advances = codepoints.map(cp => [cp, advancesByGlyph[cmap.get(cp) ?? 0] ?? 0] as const);

  const glyphs = [...new Set(cmap.values())].sort((a, b) => a - b);
  const byGlyph = readGposKerning(tables, glyphs) ?? readLegacyKerning(tables);
  const kerning: (readonly [number, number, number])[] = [];
  for (const first of codepoints) {
    for (const second of codepoints) {
      const value = byGlyph.get(`${String(cmap.get(first))},${String(cmap.get(second))}`);
      if (value !== undefined && value !== 0) kerning.push([first, second, value]);
    }
  }

  return {
    format: FONT_METRICS_FORMAT,
    source_hash: `sha256:${sha256Binary(bytes)}`,
    ...vertical,
    advances,
    kerning,
  };
}

/** L'empreinte de la table (G5.2 `metrics_hash`). */
export function fontMetricsHash(table: FontMetricsTable): string {
  return empreinte(table);
}

/** Une table prête à mesurer : index par point de code. */
export type FontMeasurer = {
  readonly table: FontMetricsTable;
  readonly advance: ReadonlyMap<number, number>;
  readonly kern: ReadonlyMap<string, number>;
};

export function fontMeasurer(table: FontMetricsTable): FontMeasurer {
  return {
    table,
    advance: new Map(table.advances.map(([cp, w]) => [cp, w])),
    kern: new Map(table.kerning.map(([a, b, v]) => [`${String(a)},${String(b)}`, v])),
  };
}

export type TextMeasure = {
  /** La largeur, dans l'unité de `fontSize`. */
  readonly width: number;
  /** Les caractères que la police ne couvre pas, dans l'ordre, sans doublon. */
  readonly missing: readonly string[];
};

/**
 * La largeur d'une ligne, chasses et paires d'approche, en NFC. Un caractère
 * non couvert ne compte pour rien et est rendu dans `missing` : c'est à
 * l'appelant de refuser, la mesure ne devine pas une largeur.
 */
export function measureText(measurer: FontMeasurer, text: string, fontSize: number): TextMeasure {
  let units = 0;
  const missing: string[] = [];
  let previous: number | null = null;
  for (const char of text.normalize('NFC')) {
    const cp = char.codePointAt(0) ?? 0;
    const advance = measurer.advance.get(cp);
    if (advance === undefined) {
      if (!missing.includes(char)) missing.push(char);
      previous = null;
      continue;
    }
    if (previous !== null) units += measurer.kern.get(`${String(previous)},${String(cp)}`) ?? 0;
    units += advance;
    previous = cp;
  }
  return { width: (units * fontSize) / measurer.table.units_per_em, missing };
}
