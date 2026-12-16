/**
 * T-0.16 — la charte d’un site, telle que la compilation la lit. À ne pas
 * confondre avec `charter-registry`, qui la décrit pour l’écran qui l’affiche.
 *
 * Q3 : « la charte d'un site est une donnée de production : elle ne sert qu'à
 * composer les supports ». Le site en a une au plus ; la lecture en refuse
 * deux plutôt que d'en choisir une.
 *
 * Deux usages, décidés par Oss53pa le 16 décembre 2026 :
 *
 * - sa version entre dans l'empreinte d'une face (annexe T, §3.1.3). C'est la
 *   version que la base tient (`charter_version`, O16), jamais l'étiquette
 *   saisie (`charter.version`) : une police dont les métriques changent fait
 *   passer la charte à la suivante (0105), et les faces deviennent périmées ;
 * - ses polices désignent leur fichier au registre (`font_asset_id`, 0104),
 *   et un livrable distribué n'incorpore qu'une police incorporable (G5.2).
 */
import { codePointCompare } from './empreinte.js';
import { guardFontEmbedding } from './font-embedding.js';
import type { EmbeddingTarget, FontAsset } from './font-embedding.js';
import type { Finding, Outcome } from './outcome.js';

export type ProductionTypeface = {
  readonly id: string;
  readonly key: string;
  readonly family: string;
  readonly weight: number;
  readonly font_asset_id: string | null;
};

export type ProductionCharter = {
  readonly id: string;
  readonly name: string;
  /** L'étiquette saisie par l'organisation (A5.8). N'entre dans aucune empreinte. */
  readonly label: string;
  /** La version courante tenue par la base (`charter_version`, O16). */
  readonly version: number;
  readonly typefaces: readonly ProductionTypeface[];
  /** Les polices du registre que les polices de la charte désignent. */
  readonly font_assets: readonly FontAsset[];
};

/**
 * L'identité de la charte dans l'empreinte d'une face (annexe T, §3.1.3), ou
 * son refus : une version qui n'est pas un entier positif ne s'empreinte pas
 * (D7.2, `DATA.HASH_INPUT_INVALID`).
 */
export function charterHashIdentity(
  charter: ProductionCharter,
): Outcome<{ readonly id: string; readonly version: string }> {
  if (!Number.isInteger(charter.version) || charter.version < 1) {
    return {
      ok: false,
      findings: [{
        code: 'DATA.HASH_INPUT_INVALID', severity: 'blocking',
        entity: { kind: 'charter', id: charter.id },
        params: { detail: `version de charte invalide (${String(charter.version)})` }, ruleRef: null,
      }],
    };
  }
  return { ok: true, value: { id: charter.id, version: String(charter.version) }, warnings: [] };
}

/**
 * G5.2 — les polices de la charte peuvent-elles entrer dans ce livrable ?
 *
 * Une police de charte sans fichier au registre n'est pas incorporable : rien
 * ne dit sous quelle licence elle serait incorporée. Les autres passent la
 * garde d'incorporation. Sans charte, le livrable n'incorpore aucune police
 * de charte et rien n'est refusé ici. L'aperçu écran n'est jamais gardé.
 */
export function guardCharterFonts(
  charter: ProductionCharter | null | undefined,
  target: EmbeddingTarget,
): Outcome<null> {
  if (charter === null || charter === undefined || target === 'screen_preview') {
    return { ok: true, value: null, warnings: [] };
  }
  const findings: Finding[] = [];
  const assets = new Map(charter.font_assets.map(a => [a.id, a]));
  const used = new Map<string, FontAsset>();
  const typefaces = [...charter.typefaces].sort((a, b) => codePointCompare(a.key, b.key));
  for (const typeface of typefaces) {
    const asset = typeface.font_asset_id === null ? undefined : assets.get(typeface.font_asset_id);
    if (asset === undefined) {
      findings.push({
        code: 'FONT.NOT_EMBEDDABLE',
        severity: 'blocking',
        entity: { kind: 'charter_typeface', id: typeface.id },
        params: { family: typeface.family, target, reason: 'font_asset_missing' },
        ruleRef: 'G5.2',
      });
      continue;
    }
    used.set(asset.id, asset);
  }
  const embedding = guardFontEmbedding([...used.values()], target);
  if (!embedding.ok) findings.push(...embedding.findings);
  if (findings.length > 0) return { ok: false, findings };
  return { ok: true, value: null, warnings: [] };
}
