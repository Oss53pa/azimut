/**
 * T-1.9 — déclarer, modifier ou retirer un profil de parcours.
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
import type { SiteData, TravelProfile } from './site.js';
import { NODE_KINDS, isNodeKind } from './node-kinds.js';
import { buildCommand, type EntityCommand, type RowValues } from './site-commands.js';
import { asFormOutcome, notice, refusedBy, type FormNotice, type FormOutcome } from './form-notice.js';

export type ProfileDraft = {
  readonly key: string;
  readonly name: string;
  readonly excludedKinds: readonly string[];
  readonly requireAccessible: boolean;
  readonly honorHours: boolean;
};

/**
 * Ce qu'une modification peut changer. Le code n'en fait pas partie : les
 * demandes d'épreuve et les archives de livraison citent un profil par son
 * code, et la base refuse de le changer (0110).
 */
export type ProfileEdit = Omit<ProfileDraft, 'key'>;

export type ProfileEnvironment = {
  /** Tire l'identifiant. Injecté : une commande ne tire pas au sort. */
  readonly newId: () => string;
  /** ISO-8601, fourni par l'appelant (E5.1). */
  readonly timestamp: string;
};

const MODULE = '03-parcours';
const LINE_BREAK = /[\t\n\r]/;

/** Les refus communs à la déclaration et à la modification, dans l'ordre du formulaire. */
function fieldNotices(name: string, excludedKinds: readonly string[], extraLines: readonly string[] = []): FormNotice[] {
  const notices: FormNotice[] = [];
  if (name.trim() === '') notices.push(notice('shell.form.profile.name.required'));
  if ([name, ...extraLines].some(v => LINE_BREAK.test(v.trim()))) notices.push(notice('shell.form.profile.single_line'));
  const unknown = excludedKinds.filter(k => !isNodeKind(k));
  if (unknown.length > 0) notices.push(notice('shell.form.profile.kind.unknown', 'blocking', { kind: unknown.join(', ') }));
  return notices;
}

/** Les natures dans l'ordre de A5.3, sans doublon : deux saisies du même choix écrivent la même valeur. */
function kindsValue(excludedKinds: readonly string[]): string {
  const chosen = new Set(excludedKinds);
  return JSON.stringify(NODE_KINDS.filter(k => chosen.has(k)));
}

/** Les refus du formulaire, tous ensemble. Clé et nom sont lus sans leurs espaces de bord. */
export function validateProfileDraft(site: SiteData, draft: ProfileDraft): readonly FormNotice[] {
  const notices: FormNotice[] = [];
  const key = draft.key.trim();
  if (key === '') notices.push(notice('shell.form.profile.key.required'));
  else if (site.travel_profiles.some(p => p.key === key)) {
    notices.push(notice('shell.form.profile.key.taken', 'blocking', { key }));
  }
  return [...notices, ...fieldNotices(draft.name, draft.excludedKinds, [draft.key])];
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
  return asFormOutcome(buildCommand({
    operation: 'create', module: MODULE, table: 'travel_profile', id, org_id: site.site.org_id,
    after: {
      id, org_id: site.site.org_id, site_id: site.site.id,
      key: draft.key.trim(), name: draft.name.trim(),
      excluded_edge_kinds: kindsValue(draft.excludedKinds),
      require_accessible: draft.requireAccessible, honor_hours: draft.honorHours,
    },
    timestamp: env.timestamp, groupKey: null,
  }));
}

function rowOf(profile: TravelProfile): RowValues {
  return {
    name: profile.name,
    excluded_edge_kinds: kindsValue(profile.excluded_edge_kinds),
    require_accessible: profile.require_accessible,
    honor_hours: profile.honor_hours,
  };
}

/** Modifie un profil, son code excepté : une commande, ou les refus. */
export function updateProfileCommand(
  profile: TravelProfile,
  edit: ProfileEdit,
  timestamp: string,
): FormOutcome<EntityCommand> {
  const notices = fieldNotices(edit.name, edit.excludedKinds);
  if (notices.length > 0) return refusedBy(notices);
  const before = rowOf(profile);
  const after: RowValues = {
    name: edit.name.trim(),
    excluded_edge_kinds: kindsValue(edit.excludedKinds),
    require_accessible: edit.requireAccessible,
    honor_hours: edit.honorHours,
  };
  if (Object.keys(after).every(k => after[k] === before[k])) {
    return refusedBy([notice('shell.form.profile.unchanged', 'warning')]);
  }
  return asFormOutcome(buildCommand({
    operation: 'update', module: MODULE, table: 'travel_profile', id: profile.id, org_id: profile.org_id,
    before, after, timestamp, groupKey: null,
  }));
}

/**
 * Retire un profil ; l'inverse le recrée à l'identique. Ses caches de parcours
 * partent avec lui. Un profil qui porte un jalonnement (`wayfinding_sequence`)
 * ne se retire pas : la base le refuse (0110).
 */
export function withdrawProfileCommand(profile: TravelProfile, timestamp: string): FormOutcome<EntityCommand> {
  return asFormOutcome(buildCommand({
    operation: 'delete', module: MODULE, table: 'travel_profile', id: profile.id, org_id: profile.org_id,
    before: {
      id: profile.id, org_id: profile.org_id, site_id: profile.site_id, key: profile.key, ...rowOf(profile),
    },
    timestamp, groupKey: null,
  }));
}
