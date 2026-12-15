import { describe, it, expect } from 'vitest';
import { validateProofs } from '../validate-proofs.js';
import type { Approval, Proof, SupportVersion } from '@azimut/core-model';

/**
 * T-2.14 — cohérence du circuit de bon à tirer, au modèle de A5.6 : l'état
 * est porté par la version, l'épreuve n'en a pas, la décision écrite sur
 * l'épreuve fait la transition (D9.1).
 */
function version(overrides?: Partial<SupportVersion>): SupportVersion {
  return {
    id: 'sv-1', org_id: 'org-1', support_id: 'sup-A', version: 1,
    state: 'draft', created_at: '2026-12-01T00:00:00Z', ...overrides,
  };
}

function proof(overrides?: Partial<Proof>): Proof {
  return {
    id: 'pr-1', org_id: 'org-1', support_version_id: 'sv-1',
    storage_path: 'proofs/pr-1.pdf', issued_at: '2026-12-02T00:00:00Z', ...overrides,
  };
}

function approval(overrides?: Partial<Approval>): Approval {
  return {
    id: 'ap-1', org_id: 'org-1', proof_id: 'pr-1', decision: 'approved',
    user_id: 'user-1', comment: '', decided_at: '2026-12-03T00:00:00Z', signature_hash: `sha256:${'0'.repeat(64)}`, ...overrides,
  };
}

describe('T-2.14 validateProofs', () => {
  it('une version approuvée par écrit est cohérente', () => {
    const result = validateProofs([version({ state: 'approved' })], [proof()], [approval()]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toEqual({
      total_versions: 1, total_proofs: 1, total_approvals: 1,
      draft: 0, in_review: 0, approved: 1, superseded: 0,
    });
    expect(result.warnings).toHaveLength(0);
  });

  it('une version approuvée sans approbation est bloquante', () => {
    const result = validateProofs([version({ state: 'approved' })], [proof()], []);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.findings[0]?.code).toBe('DATA.PROOF_STATUS_WITHOUT_APPROVAL');
    expect(result.findings[0]?.entity).toEqual({ kind: 'support_version', id: 'sv-1' });
  });

  it('un rejet ne vaut pas approbation', () => {
    const result = validateProofs([version({ state: 'approved' })], [proof()],
      [approval({ decision: 'rejected', comment: 'Flèche inversée' })]);
    expect(result.ok).toBe(false);
  });

  it('une version remplacée a été approuvée un jour : sans approbation, bloquant (D9.1)', () => {
    const result = validateProofs([version({ state: 'superseded' })], [proof()], []);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.findings[0]?.params).toEqual({ state: 'superseded' });
  });

  it('l\'approbation sur une épreuve antérieure de la version compte', () => {
    const proofs = [
      proof({ id: 'pr-1', issued_at: '2026-12-02T00:00:00Z' }),
      proof({ id: 'pr-2', issued_at: '2026-12-04T00:00:00Z' }),
    ];
    const result = validateProofs([version({ state: 'approved' })], proofs, [approval({ proof_id: 'pr-1' })]);
    expect(result.ok).toBe(true);
  });

  it('une version en revue dont toutes les épreuves sont décidées : avertissement', () => {
    const approvals = [approval({ id: 'a1' }), approval({ id: 'a2' })];
    const result = validateProofs([version({ state: 'in_review' })], [proof()], approvals);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]?.code).toBe('DATA.PROOF_PENDING_WITH_APPROVAL');
    expect(result.warnings[0]?.params?.['approval_count']).toBe(2);
  });

  it('une version réémise après rejet n\'est pas en défaut : sa nouvelle épreuve attend sa décision', () => {
    const proofs = [
      proof({ id: 'pr-1', issued_at: '2026-12-02T00:00:00Z' }),
      proof({ id: 'pr-2', issued_at: '2026-12-05T00:00:00Z' }),
    ];
    const approvals = [approval({ proof_id: 'pr-1', decision: 'rejected', comment: 'Contraste' })];
    const result = validateProofs([version({ state: 'in_review' })], proofs, approvals);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.warnings).toHaveLength(0);
  });

  it('deux versions d\'un même support sous un même numéro : bloquant, par support trié', () => {
    const versions = [
      version({ id: 'sv-4', support_id: 'sup-B', version: 2 }),
      version({ id: 'sv-3', support_id: 'sup-B', version: 2 }),
      version({ id: 'sv-2', support_id: 'sup-A', version: 1 }),
      version({ id: 'sv-1', support_id: 'sup-A', version: 1 }),
    ];
    const result = validateProofs(versions, [], []);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    const ids = result.findings.filter(f => f.code === 'DATA.PROOF_DUPLICATE_VERSION').map(f => f.entity?.id);
    expect(ids).toEqual(['sup-A', 'sup-B']);
  });

  it('un même numéro sur deux supports, ou des numéros successifs, est permis', () => {
    const versions = [
      version({ id: 'sv-1', support_id: 'sup-A', version: 1 }),
      version({ id: 'sv-2', support_id: 'sup-B', version: 1 }),
      version({ id: 'sv-3', support_id: 'sup-A', version: 2 }),
    ];
    expect(validateProofs(versions, [], []).ok).toBe(true);
  });

  it('bloquants d\'abord, avertissements ensuite, ordre des versions par identifiant', () => {
    const versions = [
      version({ id: 'sv-z', support_id: 'sup-Z', state: 'approved' }),
      version({ id: 'sv-w', support_id: 'sup-W', state: 'in_review' }),
      version({ id: 'sv-a', support_id: 'sup-A', state: 'approved' }),
    ];
    const proofs = [proof({ id: 'pr-w', support_version_id: 'sv-w' })];
    const result = validateProofs(versions, proofs, [approval({ proof_id: 'pr-w' })]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.findings.map(f => f.entity?.id)).toEqual(['sv-a', 'sv-z', 'sv-w']);
  });

  it('les approbations orphelines sont comptées sans être interprétées', () => {
    const result = validateProofs([version()], [proof()], [approval({ proof_id: 'pr-absente' })]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.total_approvals).toBe(1);
    expect(result.warnings).toHaveLength(0);
  });

  it('compte les états des versions', () => {
    const versions = [
      version({ id: 'sv-1', version: 1, state: 'superseded' }),
      version({ id: 'sv-2', version: 2, state: 'approved' }),
      version({ id: 'sv-3', version: 3, state: 'in_review' }),
      version({ id: 'sv-4', version: 4, state: 'draft' }),
    ];
    const proofs = [
      proof({ id: 'pr-1', support_version_id: 'sv-1' }),
      proof({ id: 'pr-2', support_version_id: 'sv-2' }),
      proof({ id: 'pr-3', support_version_id: 'sv-3' }),
    ];
    const approvals = [approval({ id: 'a1', proof_id: 'pr-1' }), approval({ id: 'a2', proof_id: 'pr-2' })];
    const result = validateProofs(versions, proofs, approvals);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({ draft: 1, in_review: 1, approved: 1, superseded: 1 });
  });

  it('entrées vides', () => {
    const result = validateProofs([], [], []);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.total_versions).toBe(0);
  });

  it('déterministe (INV-4) : même résultat quel que soit l\'ordre d\'entrée', () => {
    const versions = [version({ id: 'sv-b', state: 'approved' }), version({ id: 'sv-a', support_id: 'sup-B', state: 'approved' })];
    const forward = validateProofs(versions, [], []);
    const backward = validateProofs([...versions].reverse(), [], []);
    expect(forward).toStrictEqual(backward);
  });
});
