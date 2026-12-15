import { describe, it, expect } from 'vitest';
import { DECISION_COMMENT_MAX, decideProof, decisionIsValid } from '../proof-decision.js';

const CONFIG = { url: 'https://example.invalid/rest/v1', apiKey: 'clé-de-test', schema: 'azimut', accessToken: 'jeton' };
const ORG = 'aaaaaaaa-0000-4000-8000-0000000000a1';
const VERSION = 'aaaaaaaa-0000-4000-8000-0000000000b2';
const PROOF = 'aaaaaaaa-0000-4000-8000-0000000000c3';
const APPROVE = { orgId: ORG, versionId: VERSION, decision: 'approved' as const, comment: '' };

function scripted(answers: readonly { status: number; body: unknown }[]) {
  const calls: { url: string; init: RequestInit | undefined }[] = [];
  let i = 0;
  const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    const a = answers[Math.min(i++, answers.length - 1)] ?? { status: 500, body: null };
    return new Response(JSON.stringify(a.body), { status: a.status });
  }) as unknown as typeof fetch;
  return { calls, fetchImpl };
}

describe('T-2.14 — la décision sur une version en revue', () => {
  it('écrit l’approbation sur la dernière épreuve émise, sans proposer de signature', async () => {
    const r = scripted([{ status: 200, body: [{ id: PROOF }] }, { status: 201, body: [{ id: 'a1' }] }]);
    expect(await decideProof(CONFIG, APPROVE, r.fetchImpl)).toBe('recorded');
    expect(r.calls[0]?.url).toContain(`support_version_id=eq.${VERSION}`);
    expect(r.calls[0]?.url).toContain('order=issued_at.desc');
    expect(JSON.parse(String(r.calls[1]?.init?.body))).toEqual({
      org_id: ORG, proof_id: PROOF, decision: 'approved', comment: '',
    });
  });

  it('un rejet sans motif, un motif trop long, une version illisible : rien n’est envoyé', async () => {
    for (const d of [
      { ...APPROVE, decision: 'rejected' as const, comment: '   ' },
      { ...APPROVE, comment: 'x'.repeat(DECISION_COMMENT_MAX + 1) },
      { ...APPROVE, versionId: 'v1' },
    ]) {
      expect(decisionIsValid(d)).toBe(false);
      const r = scripted([{ status: 200, body: [] }]);
      expect(await decideProof(CONFIG, d, r.fetchImpl)).toBe('invalid');
      expect(r.calls).toEqual([]);
    }
  });

  it('sans épreuve, ou refusée par la base : dit comme tel', async () => {
    expect(await decideProof(CONFIG, APPROVE, scripted([{ status: 200, body: [] }]).fetchImpl)).toBe('no_proof');
    expect(await decideProof(CONFIG, APPROVE, scripted([
      { status: 200, body: [{ id: PROOF }] }, { status: 403, body: { message: 'rls' } },
    ]).fetchImpl)).toBe('refused');
  });
});
