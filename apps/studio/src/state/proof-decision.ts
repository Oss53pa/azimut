/**
 * T-2.14, D9.1 — la décision du représentant du maître d'ouvrage sur une
 * version en revue : approbation, ou rejet motivé.
 *
 * Le poste écrit une ligne `approval` sur l'épreuve en attente de la version,
 * et rien d'autre : la base exige le rôle `owner_rep` et l'identité de
 * l'écrivain (0052), recopie l'empreinte du contenu signé (0101) et fait la
 * transition de la version (0098). Insertion seule : rien ne s'annule.
 */
import type { SinkConfig } from './postgrest-sink.js';
import { call, firstRow, jobHeaders } from './service-job-http.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** La borne du motif, la même qu'en base (0101). Constante technique. */
export const DECISION_COMMENT_MAX = 2000;

export type ProofDecision = {
  readonly orgId: string;
  readonly versionId: string;
  readonly decision: 'approved' | 'rejected';
  readonly comment: string;
};

export type DecisionOutcome = 'recorded' | 'invalid' | 'no_proof' | 'refused';

/** Vrai si la décision se soumet : identifiants lisibles, motif présent pour un rejet, borné. */
export function decisionIsValid(d: ProofDecision): boolean {
  if (!UUID.test(d.orgId) || !UUID.test(d.versionId)) return false;
  if (d.comment.length > DECISION_COMMENT_MAX) return false;
  return d.decision === 'approved' || d.comment.trim() !== '';
}

/**
 * L'épreuve en attente de la version : la dernière émise. Une version en
 * revue n'en a qu'une sans décision (0098), et c'est la plus récente.
 */
async function pendingProof(config: SinkConfig, versionId: string, fetchImpl: typeof fetch): Promise<string | null> {
  const search = new URLSearchParams({
    select: 'id', support_version_id: `eq.${versionId}`, order: 'issued_at.desc,id.desc', limit: '1',
  });
  const row = await firstRow(await call(fetchImpl, `${config.url}/proof?${search.toString()}`, {
    headers: jobHeaders(config, false),
  }));
  const id = row?.['id'];
  return typeof id === 'string' && UUID.test(id) ? id : null;
}

export async function decideProof(
  config: SinkConfig, d: ProofDecision, fetchImpl: typeof fetch = fetch,
): Promise<DecisionOutcome> {
  if (!decisionIsValid(d)) return 'invalid';
  const proofId = await pendingProof(config, d.versionId, fetchImpl);
  if (proofId === null) return 'no_proof';
  const row = await firstRow(await call(fetchImpl, `${config.url}/approval?select=id`, {
    method: 'POST',
    headers: jobHeaders(config, true),
    body: JSON.stringify({ org_id: d.orgId, proof_id: proofId, decision: d.decision, comment: d.comment.trim() }),
  }));
  return typeof row?.['id'] === 'string' ? 'recorded' : 'refused';
}
