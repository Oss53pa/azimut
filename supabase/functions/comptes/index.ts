/**
 * AUTH.7 — point d'entrée de la fonction serveur `comptes` (Supabase Edge
 * Functions, Deno). La logique est dans `handler.ts`.
 *
 * Réglages, tous requis (un manquant rend 503 à toute requête) :
 *   SUPABASE_URL, ou AZIMUT_AUTH_URL et AZIMUT_REST_URL ;
 *   SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY ;
 *   AZIMUT_ALLOWED_ORIGIN, l'origine de l'atelier ;
 *   AZIMUT_ACCOUNTS_RATE_PER_MINUTE, requêtes par adresse et par minute.
 * PORT n'est lu qu'hors plateforme, pour l'essai.
 */
import { createLimiter, handle, readConfig } from './handler.ts';

const config = readConfig(name => Deno.env.get(name));
const limiter = createLimiter(config?.ratePerMinute ?? 1);
const deps = { fetch: (input: string, init?: RequestInit) => fetch(input, init), now: () => Date.now() };
const port = Number(Deno.env.get('PORT') ?? '8000');

Deno.serve({ port, hostname: Deno.env.get('HOSTNAME') ?? '0.0.0.0' }, request =>
  handle(request, config, deps, limiter));
