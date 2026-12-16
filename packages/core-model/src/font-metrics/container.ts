/**
 * G5.1 — lecture du conteneur d'une police : OpenType nu ou WOFF2.
 *
 * Décision d'Oss53pa du 16 décembre 2026 : un lecteur écrit ici, limité aux
 * tables dont la mesure a besoin, sans bibliothèque nouvelle. La
 * décompression du WOFF2 (Brotli) est injectée par l'appelant : core-model
 * reste pur et ne charge aucun module de Node.
 *
 * Ce qui n'est pas lu est refusé : WOFF 1, collections, tables transformées
 * dont la mesure aurait besoin sous une forme inconnue.
 */

/** Décompresse un flux Brotli. Fourni par l'appelant (Node : `brotliDecompressSync`). */
export type Decompress = (compressed: Uint8Array) => Uint8Array;

/** Lecture bornée, gros-boutienne. Toute lecture hors du tampon lève. */
export class Reader {
  private readonly view: DataView;

  constructor(readonly bytes: Uint8Array) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  get length(): number { return this.bytes.byteLength; }

  private check(offset: number, size: number): void {
    if (!Number.isInteger(offset) || offset < 0 || offset + size > this.bytes.byteLength) {
      throw new Error(`police : lecture hors table (${String(offset)} + ${String(size)})`);
    }
  }

  u8(offset: number): number { this.check(offset, 1); return this.view.getUint8(offset); }
  u16(offset: number): number { this.check(offset, 2); return this.view.getUint16(offset); }
  i16(offset: number): number { this.check(offset, 2); return this.view.getInt16(offset); }
  u32(offset: number): number { this.check(offset, 4); return this.view.getUint32(offset); }
  tag(offset: number): string {
    this.check(offset, 4);
    return String.fromCharCode(this.u8(offset), this.u8(offset + 1), this.u8(offset + 2), this.u8(offset + 3));
  }
  slice(offset: number, length: number): Uint8Array {
    this.check(offset, length);
    return this.bytes.subarray(offset, offset + length);
  }
}

/** Une table lue, et si WOFF2 l'a transformée (seul `hmtx` est accepté ainsi). */
export type FontTable = { readonly data: Uint8Array; readonly transformed: boolean };

export type FontTables = ReadonlyMap<string, FontTable>;

/** Les étiquettes connues de WOFF2 (§5.1 de sa spécification), dans l'ordre. */
const WOFF2_KNOWN_TAGS: readonly string[] = [
  'cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm',
  'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern',
  'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC',
  'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar',
  'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty',
  'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat',
  'Gloc', 'Feat', 'Sill',
];

/** Entier de base 128 de WOFF2 : au plus cinq octets, sans zéro de tête. */
function base128(r: Reader, offset: number): { value: number; next: number } {
  let value = 0;
  for (let i = 0; i < 5; i++) {
    const byte = r.u8(offset + i);
    if (i === 0 && byte === 0x80) throw new Error('police : entier WOFF2 mal formé');
    if (value > 0x1ffffff) throw new Error('police : entier WOFF2 trop grand');
    value = value * 128 + (byte & 0x7f);
    if ((byte & 0x80) === 0) return { value, next: offset + i + 1 };
  }
  throw new Error('police : entier WOFF2 trop long');
}

function readWoff2(r: Reader, decompress: Decompress): FontTables {
  const flavor = r.tag(4);
  if (flavor === 'ttcf') throw new Error('police : collection WOFF2 non lue');
  const numTables = r.u16(12);
  const totalCompressedSize = r.u32(20);
  let offset = 48;
  const entries: { tag: string; length: number; transformed: boolean }[] = [];
  for (let i = 0; i < numTables; i++) {
    const flags = r.u8(offset);
    offset += 1;
    const index = flags & 0x3f;
    let tag: string;
    if (index === 63) {
      tag = r.tag(offset);
      offset += 4;
    } else {
      const known = WOFF2_KNOWN_TAGS[index];
      if (known === undefined) throw new Error('police : étiquette WOFF2 inconnue');
      tag = known;
    }
    const version = (flags >> 6) & 3;
    const orig = base128(r, offset);
    offset = orig.next;
    // glyf et loca : la version 0 est la transformée ; ailleurs, la version 0 est l'identité.
    const nullTransform = tag === 'glyf' || tag === 'loca' ? version === 3 : version === 0;
    let length = orig.value;
    if (!nullTransform) {
      const t = base128(r, offset);
      offset = t.next;
      length = t.value;
    }
    entries.push({ tag, length, transformed: !nullTransform });
  }
  const stream = decompress(r.slice(offset, totalCompressedSize));
  const tables = new Map<string, FontTable>();
  let cursor = 0;
  for (const entry of entries) {
    if (cursor + entry.length > stream.byteLength) throw new Error('police : flux WOFF2 tronqué');
    tables.set(entry.tag, { data: stream.subarray(cursor, cursor + entry.length), transformed: entry.transformed });
    cursor += entry.length;
  }
  return tables;
}

function readSfnt(r: Reader): FontTables {
  const numTables = r.u16(4);
  const tables = new Map<string, FontTable>();
  for (let i = 0; i < numTables; i++) {
    const record = 12 + i * 16;
    const tag = r.tag(record);
    tables.set(tag, { data: r.slice(r.u32(record + 8), r.u32(record + 12)), transformed: false });
  }
  return tables;
}

/** Les tables d'une police, OpenType nu ou WOFF2. */
export function readFontTables(bytes: Uint8Array, decompress: Decompress): FontTables {
  const r = new Reader(bytes);
  const signature = r.tag(0);
  if (signature === 'wOF2') return readWoff2(r, decompress);
  if (signature === 'wOFF') throw new Error('police : WOFF 1 non lu, fournir du WOFF2 ou de l’OpenType');
  if (signature === 'OTTO' || r.u32(0) === 0x00010000 || signature === 'true') return readSfnt(r);
  throw new Error('police : signature inconnue');
}

/** Une table requise, ou une erreur qui la nomme. */
export function requireTable(tables: FontTables, tag: string): Reader {
  const table = tables.get(tag);
  if (table === undefined) throw new Error(`police : table ${tag} absente`);
  if (table.transformed && tag !== 'hmtx') throw new Error(`police : table ${tag} transformée, non lue`);
  return new Reader(table.data);
}
