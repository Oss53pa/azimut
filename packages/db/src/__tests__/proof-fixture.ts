import type postgres from 'postgres';

/**
 * Une épreuve émise pour un décor d'essai (A5.6, D9.1) : une version de
 * support en brouillon, l'épreuve qui la vise, puis la version en revue,
 * empreinte figée. C'est le chemin du travail `issue_proof` (0098) ; la
 * connexion d'essai est celle d'un membre du service de compilation, ce que
 * `session_is_compiler()` exige.
 *
 * Écrit sous l'identité courante de la transaction : le décor doit l'avoir
 * posée sur un rôle d'écriture de l'organisation.
 */
export const FIXTURE_CONTENT_HASH = `sha256:${'a'.repeat(64)}`;

export interface FixtureProof {
  readonly orgId: string;
  readonly supportId: string;
  readonly versionId: string;
  readonly proofId: string;
}

export async function issueFixtureProof(tx: postgres.TransactionSql, p: FixtureProof): Promise<void> {
  await tx`insert into azimut.support_version(id,org_id,support_id,version,state)
           values (${p.versionId},${p.orgId},${p.supportId},0,'draft')`;
  await tx`insert into azimut.proof(id,org_id,support_version_id,storage_path)
           values (${p.proofId},${p.orgId},${p.versionId},${`proofs/${p.versionId}.pdf`})`;
  await tx`update azimut.support_version set state = 'in_review', content_hash = ${FIXTURE_CONTENT_HASH}
           where id = ${p.versionId}`;
}
