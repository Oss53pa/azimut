/**
 * AUTH.7 — la racine des fonctions serveur, où vit `comptes` (O3).
 *
 * Comme l'API et le service d'authentification, elle vient de
 * l'environnement de build et de lui seul (A2.4). Sans elle, les actes qui
 * exigent la fonction — accepter une invitation en créant le compte,
 * réinitialiser un membre — se disent indisponibles ; tout le reste marche.
 */
export type AccountsEnv = {
  readonly VITE_AZIMUT_FUNCTIONS_URL?: string | undefined;
  readonly VITE_AZIMUT_API_KEY?: string | undefined;
};

export type AccountsConfig = {
  /** L'adresse de la fonction `comptes`. */
  readonly url: string;
  /** Clé publiable, que la passerelle des fonctions attend. */
  readonly apiKey: string;
};

function trimmed(value: string | undefined): string {
  return value === undefined ? '' : value.trim();
}

export function accountsConfigFrom(env: AccountsEnv): AccountsConfig | null {
  const root = trimmed(env.VITE_AZIMUT_FUNCTIONS_URL).replace(/\/+$/, '');
  const apiKey = trimmed(env.VITE_AZIMUT_API_KEY);
  if (root === '' || apiKey === '') return null;
  return { url: `${root}/comptes`, apiKey };
}

export function appAccountsConfig(): AccountsConfig | null {
  return accountsConfigFrom(import.meta.env as AccountsEnv);
}
