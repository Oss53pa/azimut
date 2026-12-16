/**
 * AUTH.7 — les membres, dans le gabarit « registre » de l'application : la
 * liste filtrée à gauche, l'inspecteur du membre choisi à droite, avec les
 * actes qu'il permet. L'écran ne fait que proposer ; la base tranche.
 *
 * Le rattachement de l'administrateur lui-même ne porte aucun acte : se
 * désactiver ou retirer son propre second facteur d'ici couperait l'accès en
 * cours.
 */
import { type JSX, useMemo, useState } from 'react';
import { Button, DataTable, Tag, SPACE, TEXT, LABEL_STYLE } from '../../components/ui/index.js';
import type { Column } from '../../components/ui/index.js';
import { Inspector, InspectorEmpty, RegisterLayout } from '../../app/templates/index.js';
import { useI18n } from '../../i18n/useI18n.js';
import type { Member } from '../../auth/accounts-api.js';
import { memberName } from './member-name.js';

export type MemberAct = 'deactivate' | 'reset_password' | 'reset_mfa';
type Filter = 'all' | 'active' | 'deactivated';

export function MembersRegister({ members, selfId, busy, onAct }: {
  readonly members: readonly Member[];
  readonly selfId: string | null;
  readonly busy: boolean;
  readonly onAct: (act: MemberAct, member: Member) => void;
}): JSX.Element {
  const { t, lang } = useI18n();
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<string | null>(null);

  // Les actifs d'abord, puis par nom, dans la langue de l'écran.
  const sorted = useMemo(() => [...members].sort((a, b) =>
    Number(a.deactivatedAt !== null) - Number(b.deactivatedAt !== null)
    || memberName(a, t).localeCompare(memberName(b, t), lang)), [members, t, lang]);
  const rows = sorted.filter(m => filter === 'all' || (filter === 'active') === (m.deactivatedAt === null));
  const active = members.filter(m => m.deactivatedAt === null).length;
  const current = members.find(m => m.userId === selected);

  const columns: readonly Column<Member>[] = [
    {
      id: 'name', header: t('shell.members.col.name'),
      cell: m => (
        <span style={{ fontWeight: m.userId === selected ? 500 : 400 }}>
          {m.userId === selfId ? t('shell.members.you', { name: memberName(m, t) }) : memberName(m, t)}
        </span>
      ),
    },
    { id: 'role', header: t('shell.members.col.role'), cell: m => t(`shell.auth.role.${m.role}`) },
    {
      id: 'state', header: t('shell.members.col.state'),
      cell: m => (m.deactivatedAt === null
        ? <Tag label={t('shell.members.state.active')} severity="valid" />
        : <Tag label={t('shell.members.state.deactivated')} muted />),
    },
  ];

  return (
    <RegisterLayout
      title={t('shell.members.nav')}
      summary={t('shell.members.register.summary', { active, deactivated: members.length - active })}
      filtersLabel={t('shell.members.filter.label')}
      filters={(['all', 'active', 'deactivated'] as const).map(id => ({ id, label: t(`shell.members.filter.${id}`) }))}
      filter={filter}
      onFilter={(id) => { if (id === 'all' || id === 'active' || id === 'deactivated') setFilter(id); }}
      shown={t('shell.members.register.shown', { count: rows.length })}
      inspector={current === undefined
        ? <InspectorEmpty text={t('shell.members.inspector.empty')} />
        : <MemberInspector member={current} self={current.userId === selfId} busy={busy} onAct={onAct} />}
    >
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={m => m.userId}
        selectedKey={selected ?? undefined}
        onSelect={(m) => { setSelected(m.userId); }}
        empty={t('shell.members.empty')}
      />
    </RegisterLayout>
  );
}

function MemberInspector({ member, self, busy, onAct }: {
  readonly member: Member;
  readonly self: boolean;
  readonly busy: boolean;
  readonly onAct: (act: MemberAct, member: Member) => void;
}): JSX.Element {
  const { t, lang } = useI18n();
  const deactivated = member.deactivatedAt !== null;
  const since = member.deactivatedAt === null ? null
    : new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(member.deactivatedAt));
  const rows = [
    { id: 'role', label: t('shell.members.inspector.role'), value: t(`shell.auth.role.${member.role}`) },
    {
      id: 'state', label: t('shell.members.inspector.state'),
      value: t(deactivated ? 'shell.members.state.deactivated' : 'shell.members.state.active'),
    },
    ...(since === null ? [] : [{ id: 'since', label: t('shell.members.inspector.since'), value: since }]),
    { id: 'id', label: t('shell.members.inspector.id'), value: member.userId.slice(0, 8) },
  ];
  const note = self ? t('shell.members.inspector.self') : deactivated ? t('shell.members.inspector.deactivated') : null;

  return (
    <Inspector
      title={memberName(member, t)}
      subtitle={t(`shell.auth.role.${member.role}`)}
      sections={[{ id: 'membership', title: t('shell.members.inspector.section'), rows }]}
    >
      <section style={{ padding: '12px 16px', display: 'grid', gap: SPACE.sm }}>
        <h3 style={{ ...LABEL_STYLE, margin: 0 }}>{t('shell.members.inspector.acts')}</h3>
        {note !== null ? (
          <p style={{ margin: 0, fontSize: TEXT.small, color: 'var(--text-muted)' }}>{note}</p>
        ) : (
          <>
            <Button rank="secondary" disabled={busy} onClick={() => { onAct('reset_password', member); }}>
              {t('shell.members.reset_password')}
            </Button>
            <Button rank="secondary" disabled={busy} onClick={() => { onAct('reset_mfa', member); }}>
              {t('shell.members.reset_mfa')}
            </Button>
            <Button rank="secondary" disabled={busy} onClick={() => { onAct('deactivate', member); }}>
              {t('shell.members.deactivate')}
            </Button>
          </>
        )}
      </section>
    </Inspector>
  );
}
