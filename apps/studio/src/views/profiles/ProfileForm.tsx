import { type JSX, useMemo, useState } from 'react';
import { NODE_KINDS, asList, declareProfileCommand, type NodeKind } from '@azimut/core-model';
import { useSiteData } from '../../context/useSiteData.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Panel, TextField, MultiChoice, Toggle, Button, StateBanner, SPACE, type Option } from '../../components/ui/index.js';
import { Note } from '../../app/templates/index.js';
import { useCommandWrite } from '../../state/use-command-write.js';
import { FindingList } from '../message-schedule/FindingList.js';
import { NoticeList } from '../message-schedule/NoticeList.js';

function nodeKindKey(kind: NodeKind): `conception.graph.node.kind.${NodeKind}` {
  return `conception.graph.node.kind.${kind}`;
}

/**
 * T-1.9 — déclarer un profil de parcours. Le profil part en commande sur
 * `travel_profile` (module 03), le site se relit, et le registre le montre.
 * La base refuse ce que le formulaire refuse (0109) : la saisie ici n'est
 * qu'une aide.
 *
 * Sans base configurée, le formulaire est inactif et le dit : rien n'est
 * simulé en mémoire.
 */
export function ProfileForm(): JSX.Element {
  const site = useSiteData();
  const { t } = useI18n();
  const write = useCommandWrite();
  const { readonly, busy, findings, notices, done } = write;

  const [key, setKey] = useState('');
  const [name, setName] = useState('');
  const [excluded, setExcluded] = useState<readonly string[]>([]);
  const [accessible, setAccessible] = useState(false);
  const [hours, setHours] = useState(false);
  const kindOptions: readonly Option[] = useMemo(
    () => NODE_KINDS.map(kind => ({ value: kind, label: t(nodeKindKey(kind)) })),
    [t],
  );

  function declare(): void {
    const outcome = declareProfileCommand(site, {
      key, name, excludedKinds: excluded, requireAccessible: accessible, honorHours: hours,
    }, { newId: () => crypto.randomUUID(), timestamp: new Date().toISOString() });
    void write.send(asList(outcome), 'conception.profiles.form.done').then(ok => {
      if (ok) { setKey(''); setName(''); setExcluded([]); setAccessible(false); setHours(false); }
    });
  }

  const inactive = readonly || busy;
  return (
    <Panel title={t('conception.profiles.form.panel')}>
      <div style={{ display: 'grid', gap: SPACE.md }}>
        {readonly && <StateBanner severity="info" message={t('conception.profiles.form.readonly')} />}
        {done !== null && <StateBanner severity="valid" message={t(done)} />}
        <TextField
          label={t('conception.profiles.form.key')}
          value={key}
          onChange={setKey}
          hint={t('conception.profiles.form.key.hint')}
          disabled={inactive}
        />
        <TextField label={t('conception.profiles.form.name')} value={name} onChange={setName} disabled={inactive} />
        <Toggle label={t('conception.profiles.form.accessible')} checked={accessible} onChange={setAccessible} disabled={inactive} />
        <Toggle label={t('conception.profiles.form.hours')} checked={hours} onChange={setHours} disabled={inactive} />
        <MultiChoice
          label={t('conception.profiles.form.excluded')}
          hint={t('conception.profiles.form.excluded.hint')}
          options={kindOptions}
          selected={excluded}
          onChange={setExcluded}
          disabled={inactive}
        />
        <FindingList findings={findings} empty="" />
        <NoticeList notices={notices} />
        <div>
          <Button rank="primary" onClick={declare} disabled={inactive}>
            {t('conception.profiles.form.submit')}
          </Button>
        </div>
        <Note>{t('conception.profiles.form.weights')}</Note>
      </div>
    </Panel>
  );
}
