import { describe, it, expect } from 'vitest';
import { readProofJob, requestProofIssue } from '../proof-issue-request.js';

const CONFIG = { url: 'https://example.invalid/rest/v1', apiKey: 'clé-de-test', schema: 'azimut', accessToken: 'jeton' };
const ORG = 'aaaaaaaa-0000-4000-8000-0000000000a1';
const SITE = 'aaaaaaaa-0000-4000-8000-0000000000b1';
const VERSION = 'aaaaaaaa-0000-4000-8000-0000000000b2';
const JOB = 'aaaaaaaa-0000-4000-8000-0000000000c1';
const PROOF = 'aaaaaaaa-0000-4000-8000-0000000000c3';
const HASH = `sha256:${'ab'.repeat(32)}`;
const TARGET = { orgId: ORG, siteId: SITE, versionId: VERSION, profileKey: 'standard' };

function answering(status: number, body: unknown) {
  const calls: { url: string; init: RequestInit | undefined }[] = [];
  const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    return new Response(JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
  return { calls, fetchImpl };
}

describe('T-2.14 — demander l’émission d’une épreuve au service', () => {
  it('pose un travail issue_proof pour la version, et rend son identifiant', async () => {
    const r = answering(201, [{ id: JOB }]);
    expect(await requestProofIssue(CONFIG, TARGET, r.fetchImpl)).toBe(JOB);
    expect(JSON.parse(String(r.calls[0]?.init?.body))).toEqual({
      org_id: ORG, kind: 'issue_proof',
      payload: { site_id: SITE, support_version_id: VERSION, profile_key: 'standard' },
    });
  });

  it('un refus, un identifiant illisible, une cible mal formée : null, sans appel pour la cible', async () => {
    expect(await requestProofIssue(CONFIG, TARGET, answering(403, []).fetchImpl)).toBeNull();
    expect(await requestProofIssue(CONFIG, TARGET, answering(201, [{ id: 'x' }]).fetchImpl)).toBeNull();
    for (const bad of [{ ...TARGET, versionId: 'v1' }, { ...TARGET, profileKey: '../x' }, { ...TARGET, siteId: '' }]) {
      const r = answering(201, [{ id: JOB }]);
      expect(await requestProofIssue(CONFIG, bad, r.fetchImpl)).toBeNull();
      expect(r.calls).toEqual([]);
    }
  });

  it('l’état du travail ; réussi, il nomme l’épreuve, son empreinte et ses faces', async () => {
    const queued = answering(200, [{ state: 'queued', result: null }]);
    expect(await readProofJob(CONFIG, JOB, queued.fetchImpl)).toEqual({ state: 'queued' });
    expect(queued.calls[0]?.url).toContain('kind=eq.issue_proof');
    expect(await readProofJob(CONFIG, JOB, answering(200, [{ state: 'failed', result: null }]).fetchImpl)).toEqual({ state: 'failed' });
    expect(await readProofJob(CONFIG, JOB, answering(200, [{
      state: 'succeeded',
      result: { proof_id: PROOF, content_hash: HASH, faces: ['back', 'front'], storage_path: 'proofs/x' },
    }]).fetchImpl)).toEqual({ state: 'succeeded', proof: { proofId: PROOF, contentHash: HASH, faces: ['back', 'front'] } });
  });

  it('un résultat qui ne se relit pas : null', async () => {
    for (const result of [
      {},
      { proof_id: PROOF, content_hash: 'md5:x', faces: ['front'] },
      { proof_id: PROOF, content_hash: HASH, faces: [] },
      { proof_id: PROOF, content_hash: HASH, faces: ['front', '<svg>'] },
      { proof_id: 'p', content_hash: HASH, faces: ['front'] },
    ]) {
      expect(await readProofJob(CONFIG, JOB, answering(200, [{ state: 'succeeded', result }]).fetchImpl)).toBeNull();
    }
    expect(await readProofJob(CONFIG, JOB, answering(200, [{ state: 'bizarre' }]).fetchImpl)).toBeNull();
  });
});
