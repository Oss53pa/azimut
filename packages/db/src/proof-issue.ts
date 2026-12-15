import { sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { setSessionIdentity } from './write-path.js';

/**
 * T-2.14 — l'inscription d'une épreuve émise par le service (travail
 * `issue_proof`), et le passage de sa version en revue, empreinte figée
 * (D9.1). Un seul tenant : une épreuve sans version en revue, ou l'inverse,
 * ne peut pas rester.
 *
 * Sous l'identité du demandeur, par les politiques ordinaires (A6.1). La base
 * ne laisse ce chemin qu'au service de compilation et à un brouillon (0098) ;
 * rien n'est vérifié ici qu'elle ne vérifie déjà.
 */
export type ProofIssue = {
  readonly org_id: string;
  readonly support_version_id: string;
  readonly storage_path: string;
  readonly content_hash: string;
};

export async function recordProofIssue<TSchema extends Record<string, unknown> = Record<string, never>>(
  db: PostgresJsDatabase<TSchema>,
  userId: string,
  proof: ProofIssue,
): Promise<string> {
  return db.transaction(async tx => {
    await setSessionIdentity(tx, { userId });
    const rows = await tx.execute(sql`
      insert into azimut.proof (org_id, support_version_id, storage_path)
      values (${proof.org_id}, ${proof.support_version_id}, ${proof.storage_path})
      returning id`);
    const id = (rows as unknown as readonly { id?: unknown }[])[0]?.id;
    if (typeof id !== 'string') throw new Error('proof sans identifiant');
    const moved = await tx.execute(sql`
      update azimut.support_version
         set state = 'in_review', content_hash = ${proof.content_hash}
       where id = ${proof.support_version_id} and org_id = ${proof.org_id} and state = 'draft'
      returning id`);
    if ((moved as unknown as readonly unknown[]).length !== 1) {
      throw new Error('la version n’est plus un brouillon visible du demandeur');
    }
    return id;
  });
}
