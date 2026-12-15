/**
 * L'émetteur de commandes du poste (F15, `state/`).
 *
 * Le magasin ne sait pas écrire : il reçoit un émetteur (lot 1.2). Celui-ci
 * appelle `azimut.apply_commands`, la fonction de base posée par la migration
 * 0026, qui applique la suite en une transaction.
 *
 * Trois choses restent chez la base, et aucune ne remonte ici :
 *  · le cloisonnement, tenu par les politiques (A6.1) ;
 *  · l'atomicité, tenue par la transaction — M1 (partie M) interdit qu'un site
 *    naisse sans niveau, et trois requêtes séparées le permettraient ;
 *  · la décision de refus, que cette fonction ne réinterprète pas.
 */
import type { EntityCommand, Outcome, Finding } from '@azimut/core-model';
import type { CommandSink } from './command-store.js';
import { bearerToken } from '../auth/access-token.js';

export type SinkConfig = {
  /** Racine de l'API PostgREST. */
  readonly url: string;
  readonly apiKey: string;
  readonly schema: string;
  /** Jeton de session, quand il y en a un. */
  readonly accessToken?: string | undefined;
};

/**
 * Construit l'émetteur. `fetchImpl` est injectable pour que l'essai n'ait
 * besoin ni de réseau ni de base.
 */
export function createPostgrestSink(
  config: SinkConfig,
  fetchImpl: typeof fetch = fetch,
): CommandSink {
  return async (commands: readonly EntityCommand[]): Promise<Outcome<unknown>> => {
    if (commands.length === 0) return { ok: true, value: null, warnings: [] };

    const body = JSON.stringify({ commands: commands.map(commandPayload) });
    let response: Response;
    try {
      response = await fetchImpl(`${config.url}/rpc/apply_commands`, {
        method: 'POST',
        headers: {
          apikey: config.apiKey,
          Authorization: `Bearer ${config.accessToken ?? bearerToken(config.apiKey)}`,
          'Content-Profile': config.schema,
          'Content-Type': 'application/json',
        },
        body,
      });
    } catch {
      return { ok: false, findings: [refusal(commands, 'transport')] };
    }

    if (!response.ok) {
      // Le message de la base ne remonte pas. A6.1 : aucune ligne d'une autre
      // organisation ne doit être détectable, « y compris par message
      // d'erreur ». Seul le statut, qui ne dit rien du contenu, est conservé.
      // Lot 8 de l'audit : un dépassement de débit garde le délai que la base
      // indique, pour que l'écran dise quand réessayer.
      const retry = response.status === 429 ? response.headers.get('Retry-After') : null;
      return { ok: false, findings: [refusal(commands, String(response.status), retry)] };
    }

    return { ok: true, value: null, warnings: [] };
  };
}

/**
 * La forme que la fonction de base attend : l'opération, la table, la ligne, et
 * les deux états. Le module et l'horodatage restent au poste — la base ne les
 * lit pas, et les envoyer laisserait croire qu'elle s'en sert.
 *
 * Exportée pour que l'essai de base applique exactement ce que le poste
 * envoie. Une forme éprouvée ailleurs qu'à l'endroit où elle est construite ne
 * prouve rien.
 */
export function commandPayload(command: EntityCommand) {
  return {
    operation: command.operation,
    table: command.table,
    id: command.id,
    ...(command.before !== null ? { before: command.before } : {}),
    ...(command.after !== null ? { after: command.after } : {}),
  };
}

/**
 * Le refus d'un émetteur. `cause` est le statut HTTP, ou `transport` : le
 * message de la base ne remonte jamais (A6.1). Exporté pour l'émetteur
 * journalisé de S6.2, qui refuse de la même façon.
 */
export function refusal(
  commands: readonly EntityCommand[],
  cause: string,
  retryAfter: string | null = null,
): Finding {
  const first = commands[0];
  // Lot 8 de l'audit : le délai d'un dépassement de débit, en secondes.
  const retry = retryAfter !== null && /^\d+$/.test(retryAfter) ? { retry_after_s: Number(retryAfter) } : {};
  // S6.4, décision Q5 : un objet tenu par un autre (423) se dit par le code
  // existant de T-1.16, et non par un refus d'écriture générique.
  // M02.W11 tenue par la base (0091) : une soumission refusée faute de passage
  // du service valant pour le graphe actuel (412) se dit par le code de R12.
  if (cause === '412') {
    return {
      code: 'GRAPH.NOT_VALIDATED',
      severity: 'blocking',
      entity: first !== undefined ? { kind: 'command', id: first.id } : null,
      params: { commands: commands.length, cause },
      ruleRef: 'M02.W11',
    };
  }
  if (cause === '423') {
    return {
      code: 'EDIT.OBJECT_LOCKED',
      severity: 'warning',
      entity: first !== undefined ? { kind: 'command', id: first.id } : null,
      params: { commands: commands.length, cause },
      ruleRef: 'S-20',
    };
  }
  return {
    code: 'EDIT.WRITE_REFUSED',
    severity: 'blocking',
    entity: first !== undefined ? { kind: 'command', id: first.id } : null,
    params: { commands: commands.length, cause, ...retry },
    ruleRef: 'A6.1',
  };
}
