/**
 * T-2.14, lot 3 — demander au service l'émission d'une épreuve (travail
 * `issue_proof`), et en suivre l'issue.
 *
 * Le poste ne compose pas l'épreuve qui fait foi : il demande, et c'est le
 * service qui compose toutes les faces, refuse sur une anomalie bloquante
 * (M04.G8), dépose un PDF par face et fait passer la version en revue (D9.1).
 * La base n'admet ce passage que du service (0092). Chaque réponse est relue
 * avant de servir.
 */
import type { SinkConfig } from './postgrest-sink.js';
import { call, firstRow, jobHeaders } from './service-job-http.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HASH = /^sha256:[0-9a-f]{64}$/;
const PROFILE_KEY = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const SIDE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;

/** Demande l'émission d'une épreuve pour une version brouillon. Rend l'identifiant du travail, ou `null`. */
export async function requestProofIssue(
  config: SinkConfig,
  target: { readonly orgId: string; readonly siteId: string; readonly versionId: string; readonly profileKey: string },
  fetchImpl: typeof fetch = fetch,
): Promise<string | null> {
  const { orgId, siteId, versionId, profileKey } = target;
  if (!UUID.test(orgId) || !UUID.test(siteId) || !UUID.test(versionId) || !PROFILE_KEY.test(profileKey)) return null;
  const row = await firstRow(await call(fetchImpl, `${config.url}/job?select=id`, {
    method: 'POST',
    headers: jobHeaders(config, true),
    body: JSON.stringify({
      org_id: orgId,
      kind: 'issue_proof',
      payload: { site_id: siteId, support_version_id: versionId, profile_key: profileKey },
    }),
  }));
  const id = row?.['id'];
  return typeof id === 'string' && UUID.test(id) ? id : null;
}

export type IssuedProof = {
  readonly proofId: string;
  readonly contentHash: string;
  readonly faces: readonly string[];
};

export type ProofJob =
  | { readonly state: 'queued' | 'running' | 'failed' | 'cancelled' }
  | { readonly state: 'succeeded'; readonly proof: IssuedProof };

function issuedProofOf(result: unknown): IssuedProof | null {
  if (typeof result !== 'object' || result === null) return null;
  const r = result as Record<string, unknown>;
  const proofId = r['proof_id'];
  const contentHash = r['content_hash'];
  const faces = r['faces'];
  if (typeof proofId !== 'string' || !UUID.test(proofId)) return null;
  if (typeof contentHash !== 'string' || !HASH.test(contentHash)) return null;
  if (!Array.isArray(faces) || faces.length === 0) return null;
  const sides = (faces as unknown[]).filter((f): f is string => typeof f === 'string' && SIDE.test(f));
  if (sides.length !== faces.length) return null;
  return { proofId, contentHash, faces: sides };
}

/**
 * L'état du travail, ou `null` si la lecture a échoué ou ne se relit pas. Le
 * motif d'un refus n'est pas relu : il reste dans le journal du service, et
 * l'écran dit seulement que l'émission a été refusée.
 */
export async function readProofJob(
  config: SinkConfig, jobId: string, fetchImpl: typeof fetch = fetch,
): Promise<ProofJob | null> {
  if (!UUID.test(jobId)) return null;
  const search = new URLSearchParams({ select: 'state,result', id: `eq.${jobId}`, kind: 'eq.issue_proof' });
  const row = await firstRow(await call(fetchImpl, `${config.url}/job?${search.toString()}`, {
    headers: jobHeaders(config, false),
  }));
  const state = row?.['state'];
  if (state === 'queued' || state === 'running' || state === 'failed' || state === 'cancelled') return { state };
  if (state !== 'succeeded') return null;
  const proof = issuedProofOf(row?.['result']);
  return proof === null ? null : { state: 'succeeded', proof };
}
