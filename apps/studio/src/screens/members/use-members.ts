/**
 * AUTH.7 — les membres et les invitations en attente de l'organisation
 * courante, relus après chaque acte.
 *
 * La lecture passe par la politique de ligne : un non-administrateur ne
 * lirait que son propre rattachement et aucune invitation (0075, 0107).
 * L'écran ne s'ouvre qu'à l'`admin`, mais c'est la base qui en décide.
 */
import { useCallback, useEffect, useState } from 'react';
import type { PostgrestConfig } from '../../data/postgrest-http.js';
import { loadInvitations, loadMembers } from '../../auth/accounts-api.js';
import type { Member, PendingInvitation } from '../../auth/accounts-api.js';
import type { MembershipRole } from '../../auth/identity.js';
import type { Severity } from '../../components/ui/index.js';
import type { UiMessageKey } from '../../i18n/messages.js';

export type MembersLoad =
  | { readonly status: 'loading' }
  | { readonly status: 'failed' }
  | {
    readonly status: 'ready';
    readonly members: readonly Member[];
    readonly invitations: readonly PendingInvitation[];
  };

export function useMembers(config: PostgrestConfig | null, orgId: string): {
  readonly load: MembersLoad;
  readonly reload: () => void;
} {
  const [load, setLoad] = useState<MembersLoad>({ status: 'loading' });
  const [generation, setGeneration] = useState(0);
  const reload = useCallback(() => { setGeneration(g => g + 1); }, []);

  useEffect(() => {
    if (config === null) { setLoad({ status: 'failed' }); return undefined; }
    let live = true;
    void Promise.all([loadMembers(config, orgId), loadInvitations(config, orgId)]).then(([members, invitations]) => {
      if (!live) return;
      setLoad(members.ok && invitations.ok
        ? { status: 'ready', members: members.value, invitations: invitations.value }
        : { status: 'failed' });
    });
    return () => { live = false; };
  }, [config, orgId, generation]);

  return { load, reload };
}

/** Créer une invitation ; vrai si elle l'est. */
export type InviteAct = (email: string, role: MembershipRole) => Promise<boolean>;

/** Ce que l'écran dit après un acte. */
export type Notice = { readonly severity: Severity; readonly key: UiMessageKey };

/** Un acte de l'écran, qui rend ce qu'il faut dire, ou rien. */
export type NoticeAct = () => Promise<Notice | null>;
