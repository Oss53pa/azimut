import { asc, eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { templateSchema, type Template } from '@azimut/core-model';

import { faceTemplate } from './schema/signage.js';
import { setSessionIdentity } from './write-path.js';

type TemplateReader<TSchema extends Record<string, unknown>> = Pick<PostgresJsDatabase<TSchema>, 'select'>;

/**
 * T-2.2 — les gabarits de face (D8.2) d'une organisation, triés par clé.
 *
 * La base refuse déjà une définition non conforme (0099) ; la lecture la
 * repasse au schéma D8 pour ne livrer au moteur qu'un `Template` typé. Une
 * ligne qui n'y satisfait pas lève : un gabarit illisible ne s'ignore pas.
 *
 * Sous l'identité déjà posée par l'appelant, comme {@link loadSiteData}.
 */
export async function loadFaceTemplates<TSchema extends Record<string, unknown> = Record<string, never>>(
  db: TemplateReader<TSchema>,
  orgId: string,
): Promise<readonly Template[]> {
  const rows = await db
    .select({ key: faceTemplate.key, definition: faceTemplate.definition })
    .from(faceTemplate)
    .where(eq(faceTemplate.org_id, orgId))
    .orderBy(asc(faceTemplate.key));
  return rows.map((row) => {
    const parsed = templateSchema.safeParse(row.definition);
    if (!parsed.success || parsed.data.key !== row.key) {
      throw new Error(`face_template ${row.key} : définition non conforme à D8.2`);
    }
    return parsed.data;
  });
}

/** Les gabarits de l'organisation sous l'identité d'un utilisateur (A6.1). */
export async function loadFaceTemplatesAs<TSchema extends Record<string, unknown> = Record<string, never>>(
  db: PostgresJsDatabase<TSchema>,
  userId: string,
  orgId: string,
): Promise<readonly Template[]> {
  return db.transaction(async (tx) => {
    await setSessionIdentity(tx, { userId });
    return loadFaceTemplates(tx, orgId);
  });
}
