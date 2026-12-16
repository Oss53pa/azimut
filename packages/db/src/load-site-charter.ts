import { eq, inArray } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type { FontAsset, FontLicenceKind, ProductionCharter } from '@azimut/core-model';

import { charter, charterTypeface, charterVersion } from './schema/charters.js';
import { fontAsset } from './schema/signage.js';

type CharterReader<TSchema extends Record<string, unknown>> = Pick<PostgresJsDatabase<TSchema>, 'select'>;

const LICENCE_KINDS: readonly FontLicenceKind[] = ['open', 'purchased', 'client_supplied', 'unknown'];

function licenceKind(value: string): FontLicenceKind {
  const kind = LICENCE_KINDS.find(k => k === value);
  if (kind === undefined) throw new Error(`font_asset : nature de licence inconnue (${value})`);
  return kind;
}

/**
 * T-0.16 — la charte d'un site, pour la compilation, sous l'identité déjà
 * posée : la ligne de charte, sa version courante (`charter_version`, O16,
 * tenue par la base), ses polices et les fichiers qu'elles désignent (0104).
 *
 * Q3 parle de « la charte d'un site », au singulier, sans que la base en
 * borne le nombre : deux chartes sur un site sont refusées plutôt que d'en
 * choisir une. Aucune charte : `null`.
 */
export async function loadSiteCharter<TSchema extends Record<string, unknown> = Record<string, never>>(
  db: CharterReader<TSchema>,
  siteId: string,
): Promise<ProductionCharter | null> {
  const rows = await db.select().from(charter).where(eq(charter.site_id, siteId));
  if (rows.length === 0) return null;
  if (rows.length > 1) {
    throw new Error(`site ${siteId} : ${String(rows.length)} chartes, une seule fait foi (Q3)`);
  }
  const row = rows[0];
  if (row === undefined) return null;

  const [versionRows, typefaceRows] = await Promise.all([
    db.select().from(charterVersion).where(eq(charterVersion.charter_id, row.id)),
    db.select().from(charterTypeface).where(eq(charterTypeface.charter_id, row.id)),
  ]);
  const version = versionRows.reduce((max, v) => Math.max(max, v.version), 0);
  if (version < 1) throw new Error(`charte ${row.id} : aucune version tenue par la base (0105)`);

  const fontIds = [...new Set(typefaceRows.flatMap(t => (t.font_asset_id === null ? [] : [t.font_asset_id])))];
  const fontRows = fontIds.length > 0
    ? await db.select().from(fontAsset).where(inArray(fontAsset.id, fontIds))
    : [];
  const font_assets: FontAsset[] = fontRows.map(f => ({
    id: f.id, family: f.family, style: f.style, weight: f.weight,
    embeddable: f.embeddable, licence_kind: licenceKind(f.licence_kind), licence_ref: f.licence_ref,
  }));

  return {
    id: row.id,
    name: row.name,
    label: row.version,
    version,
    typefaces: typefaceRows.map(t => ({
      id: t.id, key: t.key, family: t.family, weight: t.weight, font_asset_id: t.font_asset_id,
    })),
    font_assets,
  };
}
