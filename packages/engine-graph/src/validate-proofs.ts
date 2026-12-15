import type {
  Approval,
  Finding,
  Outcome,
  Proof,
  SupportVersion,
} from '@azimut/core-model';
import { codePointCompare } from '@azimut/core-model';

/**
 * Cohérence du circuit de bon à tirer (T-2.14, A5.6, D9.1).
 *
 * L'état appartient à la version de support ; l'épreuve n'en porte aucun, et
 * c'est la décision écrite sur l'épreuve qui fait la transition. Trois écarts
 * sont relevés :
 *  · une version approuvée (ou remplacée, donc approuvée un jour) sans
 *    approbation sur aucune de ses épreuves — bloquant ;
 *  · une version restée en revue alors que toutes ses épreuves portent déjà
 *    une décision — avertissement ;
 *  · deux versions d'un même support sous un même numéro — bloquant.
 */
export type ProofValidationResult = {
  readonly total_versions: number;
  readonly total_proofs: number;
  readonly total_approvals: number;
  readonly draft: number;
  readonly in_review: number;
  readonly approved: number;
  readonly superseded: number;
};

export function validateProofs(
  versions: readonly SupportVersion[],
  proofs: readonly Proof[],
  approvals: readonly Approval[],
): Outcome<ProofValidationResult> {
  const findings: Finding[] = [];

  const approvalsByProof = new Map<string, Approval[]>();
  for (const a of approvals) {
    const list = approvalsByProof.get(a.proof_id) ?? [];
    list.push(a);
    approvalsByProof.set(a.proof_id, list);
  }
  const proofsByVersion = new Map<string, Proof[]>();
  for (const p of proofs) {
    const list = proofsByVersion.get(p.support_version_id) ?? [];
    list.push(p);
    proofsByVersion.set(p.support_version_id, list);
  }

  const sorted = [...versions].sort((a, b) => codePointCompare(a.id, b.id));
  for (const version of sorted) {
    const own = proofsByVersion.get(version.id) ?? [];
    if (version.state === 'approved' || version.state === 'superseded') {
      const approved = own.some(p => (approvalsByProof.get(p.id) ?? []).some(a => a.decision === 'approved'));
      if (!approved) {
        findings.push({
          code: 'DATA.PROOF_STATUS_WITHOUT_APPROVAL',
          severity: 'blocking',
          entity: { kind: 'support_version', id: version.id },
          params: { state: version.state },
          ruleRef: null,
        });
      }
    }
    // Une version en revue porte une épreuve sans décision, la dernière émise
    // (0098). Si toutes ses épreuves sont décidées, la transition manque.
    if (version.state === 'in_review' && own.length > 0) {
      const undecided = own.filter(p => (approvalsByProof.get(p.id) ?? []).length === 0).length;
      const decided = own.reduce((n, p) => n + (approvalsByProof.get(p.id) ?? []).length, 0);
      if (undecided === 0) {
        findings.push({
          code: 'DATA.PROOF_PENDING_WITH_APPROVAL',
          severity: 'warning',
          entity: { kind: 'support_version', id: version.id },
          params: { approval_count: decided },
          ruleRef: null,
        });
      }
    }
  }

  const numbersBySupport = new Map<string, number[]>();
  for (const version of sorted) {
    const list = numbersBySupport.get(version.support_id) ?? [];
    list.push(version.version);
    numbersBySupport.set(version.support_id, list);
  }
  for (const supportId of [...numbersBySupport.keys()].sort(codePointCompare)) {
    const numbers = [...(numbersBySupport.get(supportId) ?? [])].sort((a, b) => a - b);
    if (new Set(numbers).size < numbers.length) {
      findings.push({
        code: 'DATA.PROOF_DUPLICATE_VERSION',
        severity: 'blocking',
        entity: { kind: 'support', id: supportId },
        params: { versions: numbers.join(',') },
        ruleRef: null,
      });
    }
  }

  const blockings = findings.filter(f => f.severity === 'blocking');
  const warnings = findings.filter(f => f.severity !== 'blocking');
  if (blockings.length > 0) {
    return { ok: false, findings: [...blockings, ...warnings] };
  }

  const counts = { draft: 0, in_review: 0, approved: 0, superseded: 0 };
  for (const version of versions) counts[version.state]++;
  return {
    ok: true,
    value: {
      total_versions: versions.length,
      total_proofs: proofs.length,
      total_approvals: approvals.length,
      ...counts,
    },
    warnings,
  };
}
