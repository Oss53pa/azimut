/**
 * T-2.14, D9.1 — ouvrir une nouvelle version d'un support, en brouillon.
 *
 * Décision d'Oss53pa : la base numérote (0100). La commande ne porte donc pas
 * de numéro ; elle refuse ce que la base refuserait, pour le dire au
 * formulaire avant l'écriture : un support inconnu, ou qui a déjà une version
 * ouverte (brouillon ou en revue). La base le vérifie de nouveau.
 *
 * Commande du module 04. Le fichier est pur : identifiant et horodatage
 * viennent de l'appelant.
 */
import type { SiteData } from './site.js';
import { buildCommand, type EntityCommand } from './site-commands.js';
import { asFormOutcome, notice, refusedBy, type FormOutcome } from './form-notice.js';
import type { FaceEnvironment } from './support-face-commands.js';

const MODULE = '04-signaletique';

/** Vrai si le support a une version brouillon ou en revue. */
export function hasOpenVersion(site: SiteData, supportId: string): boolean {
  return site.support_versions.some(v =>
    v.support_id === supportId && (v.state === 'draft' || v.state === 'in_review'));
}

export function openSupportVersionCommand(
  site: SiteData,
  supportId: string,
  env: FaceEnvironment,
): FormOutcome<EntityCommand> {
  const support = site.supports.find(s => s.id === supportId);
  if (support === undefined) return refusedBy([notice('shell.form.version.support.unknown')]);
  if (hasOpenVersion(site, supportId)) return refusedBy([notice('shell.form.version.already_open')]);
  const id = env.newId();
  return asFormOutcome(buildCommand({
    operation: 'create', module: MODULE, table: 'support_version', id, org_id: support.org_id,
    after: { id, org_id: support.org_id, support_id: supportId, state: 'draft' },
    timestamp: env.timestamp, groupKey: null,
  }));
}
