/**
 * T-1.9 — déclarer un profil de parcours.
 *
 * Un profil est une ligne de `travel_profile` (A5.5) : une clé, un nom, les
 * natures de nœud qu'il évite, l'exigence d'accessibilité et le respect des
 * horaires. Commande du module 03, propriétaire de la table (L1). Les
 * contrôles de saisie n'ont pas de code au catalogue : ce sont des refus de
 * formulaire (D2.2). La base tient les mêmes règles de forme (0109).
 *
 * `weights` n'est pas écrit : ni le cahier ni le moteur n'en fixent la forme.
 *
 * Le fichier est pur : l'identifiant et l'horodatage viennent de l'appelant.
 */
import type { SiteData } from './site.js';
import { NODE_KINDS, isNodeKind } from './node-kinds.js';
import { buildCommand, type EntityCommand } from './site-commands.js';
import { asFormOutcome, notice, refusedBy, type FormNotice, type FormOutcome } from './form-notice.js';

export type ProfileDraft = {
  readonly key: string;
  readonly name: string;
  readonly excludedKinds: readonly string[];
  readonly requireAccessible: boolean;
  readonly honorHours: boolean;
};

export type ProfileEnvironment = {
  /** Tire l'identifiant. Injecté : une commande ne tire pas au sort. */
  readonly newId: () => string;
  /** ISO-8601, fourni par l'appelant (E5.1). */
  readonly timestamp: string;
};

const MODULE = '03-parcours';
const LINE_BREAK = /[\t\n\r]/;

/** Les refus du formulaire, tous ensemble. Clé et nom sont lus sans leurs espaces de bord. */
export function validateProfileDraft(site: SiteData, draft: ProfileDraft): readonly FormNotice[] {
  const notices: FormNotice[] = [];
  const key = draft.key.trim();
  const name = draft.name.trim();
  if (key === '') notices.push(notice('shell.form.profile.key.required'));
  else if (site.travel_profiles.some(p => p.key === key)) {
    notices.push(notice('shell.form.profile.key.taken', 'blocking', { key }));
  }
  if (name === '') notices.push(notice('shell.form.profile.name.required'));
  if (LINE_BREAK.test(key) || LINE_BREAK.test(name)) notices.push(notice('shell.form.profile.single_line'));
  const unknown = draft.excludedKinds.filter(k => !isNodeKind(k));
  if (unknown.length > 0) notices.push(notice('shell.form.profile.kind.unknown', 'blocking', { kind: unknown.join(', ') }));
  return notices;
}

/** Déclare un profil : une commande, ou les refus. */
export function declareProfileCommand(
  site: SiteData,
  draft: ProfileDraft,
  env: ProfileEnvironment,
): FormOutcome<EntityCommand> {
  const notices = validateProfileDraft(site, draft);
  if (notices.length > 0) return refusedBy(notices);
  const id = env.newId();
  // Les natures dans l'ordre de A5.3, sans doublon : deux saisies du même
  // choix écrivent la même ligne.
  const chosen = new Set(draft.excludedKinds);
  const excluded = NODE_KINDS.filter(k => chosen.has(k));
  return asFormOutcome(buildCommand({
    operation: 'create', module: MODULE, table: 'travel_profile', id, org_id: site.site.org_id,
    after: {
      id, org_id: site.site.org_id, site_id: site.site.id,
      key: draft.key.trim(), name: draft.name.trim(),
      excluded_edge_kinds: JSON.stringify(excluded),
      require_accessible: draft.requireAccessible, honor_hours: draft.honorHours,
    },
    timestamp: env.timestamp, groupKey: null,
  }));
}
