import { codePointCompare, empreinteOutcome } from './empreinte.js';
import type { Finding, Outcome } from './outcome.js';
import type { FaceTemplate } from './site-signage.js';

/**
 * T-2.14 — deux empreintes que l'émission d'une épreuve demande, et que le
 * cahier laisse ouvertes. Décisions d'Oss53pa du 15 décembre 2026.
 *
 * Toutes deux passent par la seule sérialisation canonique et la seule
 * fonction d'empreinte (D7.2) : aucune n'a de forme propre.
 */

const HASH = /^sha256:[0-9a-f]{64}$/;

function invalid(detail: string): Outcome<never> {
  const finding: Finding = {
    code: 'DATA.HASH_INPUT_INVALID', severity: 'blocking', entity: null, params: { detail }, ruleRef: null,
  };
  return { ok: false, findings: [finding] };
}

/**
 * La version d'un gabarit — T-2.14a §3.1.2 la met dans l'empreinte d'une
 * face, D8.2 ne lui donne aucun champ. Elle est l'empreinte du gabarit
 * lui-même : toute modification du gabarit la change, sans numéro tenu à la
 * main, donc sans oubli possible.
 *
 * L'organisation n'y entre pas : elle dit à qui est le gabarit, pas ce qu'il
 * est, et deux organisations portant le même gabarit en ont la même version.
 */
export function faceTemplateVersion(template: FaceTemplate): Outcome<string> {
  const content: { -readonly [K in keyof FaceTemplate]?: FaceTemplate[K] } = { ...template };
  delete content.org_id;
  return empreinteOutcome(content, { kind: 'face_template', id: template.id });
}

/** Une face, par son côté, avec l'empreinte de son contenu (D7.1). */
export type SupportFaceHash = {
  readonly side: string;
  readonly content_hash: string;
};

/**
 * L'empreinte d'un support — `support_version.content_hash` (A5.6), alors que
 * D7.1 définit l'empreinte par face. Elle compose les empreintes de ses faces,
 * triées par côté : un support est périmé dès qu'une de ses faces l'est, ce
 * que D7.3 demande (« quels supports sont périmés »).
 *
 * Refusée sans face, avec un côté en double, ou une empreinte de face qui
 * n'en est pas une : une empreinte sur une liste incomplète vaudrait moins
 * que pas d'empreinte.
 */
export function computeSupportContentHash(faces: readonly SupportFaceHash[]): Outcome<string> {
  if (faces.length === 0) return invalid('support sans face');
  const sorted = [...faces].sort((a, b) => codePointCompare(a.side, b.side));
  for (let i = 0; i < sorted.length; i++) {
    const face = sorted[i];
    if (face === undefined) continue;
    if (face.side === '') return invalid('face sans côté');
    if (!HASH.test(face.content_hash)) return invalid(`empreinte de face invalide (${face.side})`);
    if (i > 0 && sorted[i - 1]?.side === face.side) return invalid(`côté en double (${face.side})`);
  }
  return empreinteOutcome({ faces: sorted.map(f => ({ side: f.side, content_hash: f.content_hash })) });
}
