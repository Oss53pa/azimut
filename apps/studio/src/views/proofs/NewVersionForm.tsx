import { type JSX, useState } from 'react';
import { asList, codePointCompare, hasOpenVersion, openSupportVersionCommand } from '@azimut/core-model';
import { useSiteData } from '../../context/useSiteData.js';
import { useI18n } from '../../i18n/useI18n.js';
import { SelectField, Button, SPACE, type Option } from '../../components/ui/index.js';
import { useCommandWrite } from '../../state/use-command-write.js';
import { FindingList } from '../message-schedule/FindingList.js';
import { NoticeList } from '../message-schedule/NoticeList.js';

/**
 * T-2.14, D9.1 — ouvrir une version brouillon d'un support, pour la mettre
 * ensuite en épreuve. Seuls les supports sans version ouverte sont proposés ;
 * la base numérote et refuse de nouveau (0094).
 */
export function NewVersionForm(): JSX.Element {
  const site = useSiteData();
  const { t } = useI18n();
  const write = useCommandWrite();
  const [supportId, setSupportId] = useState('');

  const options: readonly Option[] = site.supports
    .filter(s => !hasOpenVersion(site, s.id))
    .map(s => ({ value: s.id, label: s.code ?? s.id }))
    .sort((a, b) => codePointCompare(a.label, b.label));
  const inactive = write.readonly || write.busy;

  function submit(): void {
    const outcome = openSupportVersionCommand(site, supportId, {
      newId: () => crypto.randomUUID(), timestamp: new Date().toISOString(),
    });
    void write.send(asList(outcome), 'conception.proofs.version.opened').then(ok => { if (ok) setSupportId(''); });
  }

  return (
    <section style={{ padding: '12px 16px', display: 'grid', gap: SPACE.md }}>
      <SelectField
        label={t('conception.proofs.version.support')}
        value={supportId}
        options={options}
        onChange={setSupportId}
        placeholder={t('conception.proofs.version.support.placeholder')}
        hint={t('conception.proofs.version.support.hint')}
        disabled={inactive || options.length === 0}
      />
      <FindingList findings={write.findings} empty="" />
      <NoticeList notices={write.notices} />
      <div>
        <Button rank="secondary" onClick={submit} disabled={inactive || supportId === ''}>
          {t('conception.proofs.version.open')}
        </Button>
      </div>
    </section>
  );
}
