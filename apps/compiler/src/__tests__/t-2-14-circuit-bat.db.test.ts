import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  asFixture, createConnection, createDb, deleteOrgFixture, enrolFixtureMembers, inCommittedFixture,
  referenceUuid, writeReferenceSite,
} from '@azimut/db';
import { refMultilevel } from '@azimut/testkit';

/**
 * T-2.14, lot 1 — le circuit du bon à tirer, en base (migration 0098).
 *
 * A5.6 : `proof (id, org_id, support_version_id, storage_path, issued_at)`.
 * D9.1 : l'état appartient à la version, les transitions non listées lèvent
 * une erreur. Décisions d'Oss53pa : modèle de A5.6, et émission par un
 * travail du compilateur (`issue_proof`).
 *
 * Chaque scénario s'écrit dans une transaction annulée, sur la connexion du
 * banc, dont le rôle de connexion est membre du service de compilation. Ce que
 * le service seul peut faire s'éprouve aussi depuis la connexion de l'API
 * (`authenticator`), qui n'en est pas membre ; sans elle, ces cas se sautent
 * sur un poste et échouent dans une chaîne qui pose `AZIMUT_REQUIRE_POSTGREST`.
 */
const URL = process.env['AZIMUT_TEST_DATABASE_URL'];
const API_URL = process.env['AZIMUT_TEST_POSTGREST_DB_URI'] ?? '';
const required = (process.env['AZIMUT_REQUIRE_POSTGREST'] ?? '') !== '';

const KEY = 't-2-14-bat';
const uuid = (id: string): string => referenceUuid(KEY, id);
const ORG = uuid(refMultilevel.organization.id);
const SUPPORT = uuid('sup-001');
const COMMITTED_VERSION = uuid('sv-committed');
const DESIGNER = 'a2140000-0000-0000-0000-0000000000d1';
/** L'empreinte figée que pose l'émission, et que la décision recopie (0101). */
const SIGNED = `sha256:${'5'.repeat(64)}`;
const OWNER_REP = 'a2140000-0000-0000-0000-0000000000e1';

type Row = Readonly<Record<string, unknown>>;
type Run = (text: string, params?: readonly (string | number)[]) => Promise<readonly Row[]>;
type Scene = { readonly run: Run; readonly as: (userId: string) => Promise<void> };

let client: ReturnType<typeof createConnection>;
let api: ReturnType<typeof createConnection> | null = null;
let db: ReturnType<typeof createDb>;

const rolledBack = new Error('annulation voulue');

/** Un scénario sous `authenticated`, toujours annulé. Rend le motif du premier refus, ou « accepté ». */
async function scene(
  conn: ReturnType<typeof createConnection>,
  work: (s: Scene) => Promise<void>,
): Promise<string> {
  try {
    await conn.begin(async tx => {
      await tx.unsafe('set local role authenticated');
      const as = async (userId: string): Promise<void> => {
        await tx.unsafe(`select set_config('azimut.current_user_id', $1, true)`, [userId]);
      };
      await as(DESIGNER);
      await work({ as, run: async (text, params = []) => [...await tx.unsafe(text, [...params])] });
      throw rolledBack;
    });
  } catch (e: unknown) {
    if (e === rolledBack) return 'accepté';
    return e instanceof Error ? e.message : String(e);
  }
  return 'accepté';
}

/**
 * Le brouillon du support : celui du décor s'il est encore ouvert, sinon une
 * version neuve. Un support n'a qu'une version ouverte à la fois (0100), et
 * c'est la base qui la numérote.
 */
async function draft(s: Scene): Promise<string> {
  const open = await s.run(`select id from azimut.support_version
    where support_id = $1 and state = 'draft'`, [SUPPORT]);
  if (open[0] !== undefined) return String(open[0]['id']);
  const rows = await s.run(`insert into azimut.support_version(org_id, support_id, version, state)
    values ($1, $2, 0, 'draft') returning id`, [ORG, SUPPORT]);
  return String(rows[0]?.['id']);
}

/** Ce que fera le travail `issue_proof` : l'épreuve, puis la version figée en revue. */
async function issue(s: Scene, versionId: string): Promise<string> {
  const rows = await s.run(`insert into azimut.proof(org_id, support_version_id, storage_path)
    values ($1, $2, $3) returning id`, [ORG, versionId, `proofs/${versionId}.pdf`]);
  await s.run(`update azimut.support_version set state = 'in_review', content_hash = $2
    where id = $1`, [versionId, SIGNED]);
  return String(rows[0]?.['id']);
}

async function decide(s: Scene, proofId: string, decision: 'approved' | 'rejected', comment = ''): Promise<void> {
  await s.as(OWNER_REP);
  await s.run(`insert into azimut.approval(org_id, proof_id, decision, user_id, comment)
    values ($1, $2, $3, $4, $5)`, [ORG, proofId, decision, OWNER_REP, comment]);
  await s.as(DESIGNER);
}

async function stateOf(s: Scene, versionId: string): Promise<string> {
  const rows = await s.run('select state from azimut.support_version where id = $1', [versionId]);
  return String(rows[0]?.['state']);
}

beforeAll(async () => {
  if (URL === undefined || URL === '') {
    throw new Error('AZIMUT_TEST_DATABASE_URL absente. Voir packages/db/migrations/ORDRE.md.');
  }
  if (API_URL === '' && required) {
    throw new Error('AZIMUT_REQUIRE_POSTGREST posée sans AZIMUT_TEST_POSTGREST_DB_URI.');
  }
  client = createConnection(URL);
  db = createDb(URL);
  if (API_URL !== '') api = createConnection(API_URL);

  await deleteOrgFixture(text => client.unsafe(text), text => client.unsafe(text), [ORG]);
  // Le site est gardé le temps de la suite : sans ses pictogrammes, que le
  // verrou d'INV-3 interdit de retirer, ni ses paquets de règles, qui ne
  // portent pas d'organisation et survivraient au retrait — le circuit n'a
  // besoin ni des uns ni des autres ;
  // sous un identifiant court propre, pour ne pas bloquer les suites qui
  // écrivent le même site de référence dans une transaction annulée.
  await inCommittedFixture(db, tx => writeReferenceSite(tx, KEY, {
    ...refMultilevel,
    organization: { ...refMultilevel.organization, slug: KEY },
    pictograms: [],
    rules_bindings: [],
  }));
  // Identifiants dérivés et constants : aucune valeur saisie n'entre ici.
  await client.unsafe(asFixture(`insert into azimut.support_version(id, org_id, support_id, version, state)
    values ('${COMMITTED_VERSION}', '${ORG}', '${SUPPORT}', 1, 'draft')`));
  await enrolFixtureMembers(text => client.unsafe(text), [
    { orgId: ORG, userId: DESIGNER, role: 'designer' },
    { orgId: ORG, userId: OWNER_REP, role: 'owner_rep' },
  ]);
});

afterAll(async () => {
  await deleteOrgFixture(text => client.unsafe(text), text => client.unsafe(text), [ORG]);
  await api?.end();
  await db.$client.end();
  await client.end();
});

describe('T-2.14 — une version naît en brouillon et ne passe en revue que par une épreuve émise', () => {
  it('une version créée hors brouillon est refusée', async () => {
    expect(await scene(client, async s => {
      await s.run(`insert into azimut.support_version(org_id, support_id, version, state)
        values ($1, $2, 7, 'in_review')`, [ORG, SUPPORT]);
    })).toMatch(/naît en brouillon/);
  });

  it('le service émet l\'épreuve et la version passe en revue, empreinte figée', async () => {
    expect(await scene(client, async s => {
      const version = await draft(s);
      await issue(s, version);
      expect(await stateOf(s, version)).toBe('in_review');
    })).toBe('accepté');
  });

  it('sans épreuve, la version ne passe pas en revue', async () => {
    expect(await scene(client, async s => {
      const version = await draft(s);
      await s.run(`update azimut.support_version set state = 'in_review' where id = $1`, [version]);
    })).toMatch(/ne s'émet que par le service/);
  });

  it('une seconde épreuve sur une version déjà en revue est refusée', async () => {
    expect(await scene(client, async s => {
      const version = await draft(s);
      await issue(s, version);
      await s.run(`insert into azimut.proof(org_id, support_version_id, storage_path)
        values ($1, $2, 'proofs/double.pdf')`, [ORG, version]);
    })).toMatch(/que sur une version en brouillon/);
  });

  it('une épreuve émise ne se modifie pas', async () => {
    expect(await scene(client, async s => {
      const proof = await issue(s, await draft(s));
      await s.run(`update azimut.proof set storage_path = 'proofs/autre.pdf' where id = $1`, [proof]);
    })).toMatch(/ne se modifie pas/);
  });

  it('le travail d\'émission entre dans la liste des travaux', async () => {
    expect(await scene(client, async s => {
      await s.run(`insert into azimut.job(org_id, kind, payload) values ($1, 'issue_proof', '{}'::jsonb)`, [ORG]);
    })).toBe('accepté');
  });
});

describe('T-2.14 — la décision écrite fait la transition (D9.1)', () => {
  it('l\'approbation approuve la version', async () => {
    expect(await scene(client, async s => {
      const version = await draft(s);
      await decide(s, await issue(s, version), 'approved');
      expect(await stateOf(s, version)).toBe('approved');
    })).toBe('accepté');
  });

  it('A12.3 : chaque décision est journalisée au nom de qui la prend (0083, 0101)', async () => {
    expect(await scene(client, async s => {
      const version = await draft(s);
      const rejected = await issue(s, version);
      await decide(s, rejected, 'rejected', 'Flèche inversée');
      const approved = await issue(s, version);
      await decide(s, approved, 'approved');
      const entries = await s.run(`select actor_id, action, entity, entity_id, after from azimut.audit_log
        where org_id = $1 and action like 'proof.%'`, [ORG]);
      const seen = entries.map(e => {
        const after = e['after'] as Record<string, unknown>;
        return [e['actor_id'], e['action'], e['entity'], e['entity_id'], after['user_id'], after['signature_hash']].join('|');
      }).sort();
      expect(seen).toEqual([
        [OWNER_REP, 'proof.approved', 'proof', approved, OWNER_REP, SIGNED].join('|'),
        [OWNER_REP, 'proof.rejected', 'proof', rejected, OWNER_REP, SIGNED].join('|'),
      ].sort());
    })).toBe('accepté');
  });

  it('le rejet sans motif est refusé', async () => {
    expect(await scene(client, async s => {
      await decide(s, await issue(s, await draft(s)), 'rejected', '  ');
    })).toMatch(/approval_rejection_has_reason/);
  });

  it('le rejet motivé rend la version au brouillon, qu\'une nouvelle épreuve remet en revue', async () => {
    expect(await scene(client, async s => {
      const version = await draft(s);
      await decide(s, await issue(s, version), 'rejected', 'Flèche inversée');
      expect(await stateOf(s, version)).toBe('draft');
      await decide(s, await issue(s, version), 'approved');
      expect(await stateOf(s, version)).toBe('approved');
    })).toBe('accepté');
  });

  it('une version approuvée remplace la précédente', async () => {
    expect(await scene(client, async s => {
      const first = await draft(s);
      await decide(s, await issue(s, first), 'approved');
      const second = await draft(s);
      await decide(s, await issue(s, second), 'approved');
      expect(await stateOf(s, first)).toBe('superseded');
      expect(await stateOf(s, second)).toBe('approved');
    })).toBe('accepté');
  });

  it('une décision sur une version qui n\'est pas en revue est refusée', async () => {
    expect(await scene(client, async s => {
      const version = await draft(s);
      const proof = await issue(s, version);
      await decide(s, proof, 'approved');
      await decide(s, proof, 'approved');
    })).toMatch(/version en revue/);
  });
});

describe('T-2.14 — les transitions non listées lèvent une erreur', () => {
  it('approuver sans décision écrite', async () => {
    expect(await scene(client, async s => {
      const version = await draft(s);
      await issue(s, version);
      await s.run(`update azimut.support_version set state = 'approved' where id = $1`, [version]);
    })).toMatch(/décision écrite/);
  });

  it('passer du brouillon à l\'approuvé', async () => {
    expect(await scene(client, async s => {
      await s.run(`update azimut.support_version set state = 'approved' where id = $1`, [await draft(s)]);
    })).toMatch(/transition interdite : draft vers approved/);
  });

  it('rendre au brouillon une version approuvée', async () => {
    expect(await scene(client, async s => {
      const version = await draft(s);
      await decide(s, await issue(s, version), 'approved');
      await s.run(`update azimut.support_version set state = 'draft' where id = $1`, [version]);
    })).toMatch(/transition interdite : approved vers draft/);
  });

  it('remplacer une version approuvée sans version plus récente approuvée', async () => {
    expect(await scene(client, async s => {
      const version = await draft(s);
      await decide(s, await issue(s, version), 'approved');
      await s.run(`update azimut.support_version set state = 'superseded' where id = $1`, [version]);
    })).toMatch(/plus récente approuvée/);
  });
});

describe('T-2.14 — la décision signe le contenu en revue (0101)', () => {
  it('la signature est l\'empreinte figée de la version, quelle que soit celle proposée', async () => {
    expect(await scene(client, async s => {
      const proof = await issue(s, await draft(s));
      await s.as(OWNER_REP);
      const rows = await s.run(`insert into azimut.approval(org_id, proof_id, decision, signature_hash)
        values ($1, $2, 'approved', $3) returning user_id, signature_hash`, [ORG, proof, `sha256:${'f'.repeat(64)}`]);
      expect(rows[0]).toEqual({ user_id: OWNER_REP, signature_hash: SIGNED });
    })).toBe('accepté');
  });

  it('une décision sur un brouillon est refusée', async () => {
    expect(await scene(client, async s => {
      const version = await draft(s);
      const rows = await s.run(`insert into azimut.proof(org_id, support_version_id, storage_path)
        values ($1, $2, 'proofs/x') returning id`, [ORG, version]);
      await decide(s, String(rows[0]?.['id']), 'approved');
    })).toMatch(/version en revue, dont l'empreinte est figée/);
  });
});

describe('T-2.14 — la base numérote les versions (0100)', () => {
  it('une version ouverte en interdit une seconde', async () => {
    expect(await scene(client, async s => {
      await draft(s);
      await s.run(`insert into azimut.support_version(org_id, support_id, version, state)
        values ($1, $2, 0, 'draft')`, [ORG, SUPPORT]);
    })).toMatch(/déjà une version ouverte/);
  });

  it('la version suivante prend le numéro suivant, quel que soit celui proposé', async () => {
    expect(await scene(client, async s => {
      const first = await draft(s);
      await decide(s, await issue(s, first), 'approved');
      const rows = await s.run(`insert into azimut.support_version(org_id, support_id, version, state)
        values ($1, $2, 99, 'draft') returning id, version`, [ORG, SUPPORT]);
      expect(rows[0]?.['version']).toBe(2);
      await decide(s, await issue(s, String(rows[0]?.['id'] ?? await draft(s))), 'approved');
      // Le chemin du studio : la commande ne porte pas de numéro.
      const third = await s.run(`insert into azimut.support_version(org_id, support_id, state)
        values ($1, $2, 'draft') returning version`, [ORG, SUPPORT]);
      expect(third[0]?.['version']).toBe(3);
    })).toBe('accepté');
  });

  it('le numéro d\'une version ne se modifie pas', async () => {
    expect(await scene(client, async s => {
      await s.run('update azimut.support_version set version = 5 where id = $1', [await draft(s)]);
    })).toMatch(/fixés à sa création/);
  });
});

describe('T-2.14 — hors du service de compilation, ni épreuve ni passage en revue', () => {
  it.skipIf(API_URL === '')('l\'API n\'émet pas d\'épreuve', async () => {
    if (api === null) throw new Error('connexion de l’API absente');
    expect(await scene(api, async s => {
      await s.run(`insert into azimut.proof(org_id, support_version_id, storage_path)
        values ($1, $2, 'proofs/forge.pdf')`, [ORG, COMMITTED_VERSION]);
    })).toMatch(/ne s'émet que par le service/);
  });

  it.skipIf(API_URL === '')('l\'API ne met pas une version en revue', async () => {
    if (api === null) throw new Error('connexion de l’API absente');
    expect(await scene(api, async s => {
      await s.run(`update azimut.support_version set state = 'in_review' where id = $1`, [COMMITTED_VERSION]);
    })).toMatch(/ne s'émet que par le service/);
  });
});
