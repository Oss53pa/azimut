/**
 * Les appels du poste au service par la file des travaux (QB0) : en-têtes,
 * première ligne relue, appel qui ne lève pas. Partagés par la validation du
 * graphe et l'émission d'épreuve, pour qu'une seule façon d'appeler existe.
 */
import type { SinkConfig } from './postgrest-sink.js';
import { bearerToken } from '../auth/access-token.js';

export function jobHeaders(config: SinkConfig, write: boolean): Record<string, string> {
  return {
    apikey: config.apiKey,
    Authorization: `Bearer ${config.accessToken ?? bearerToken(config.apiKey)}`,
    [write ? 'Content-Profile' : 'Accept-Profile']: config.schema,
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(write ? { Prefer: 'return=representation' } : {}),
  };
}

export async function firstRow(response: Response | null): Promise<Record<string, unknown> | null> {
  if (response === null || !response.ok) return null;
  try {
    const rows = await response.json() as unknown;
    const row = Array.isArray(rows) ? rows[0] as unknown : null;
    return typeof row === 'object' && row !== null ? row as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

export async function call(fetchImpl: typeof fetch, url: string, init: RequestInit): Promise<Response | null> {
  try {
    return await fetchImpl(url, init);
  } catch {
    return null;
  }
}
