import { type JSX, useMemo, useState } from 'react';
import type { Finding, FormNotice } from '@azimut/core-model';
import { useI18n } from '../i18n/useI18n.js';
import { useSessionIdentity } from '../auth/identity.js';
import { Button, Panel, SelectField, StateBanner } from '../components/ui/index.js';
import { SPACE } from '../components/ui/tokens.js';
import { FindingList } from '../views/message-schedule/FindingList.js';
import { NoticeList } from '../views/message-schedule/NoticeList.js';
import { levelsOfSession } from '../state/session-scope.js';
import { reportLevel } from '../state/level-report.js';
import type { TrancheSession } from '../app/useTrancheSession.js';

/**
 * E7.2 et T-1.2c — report de niveau, depuis le niveau en cours vers un autre
 * niveau du site. La règle est dans `state/level-report.ts`.
 */
export function LevelReportPanel({ session, levelId }: {
  readonly session: TrancheSession;
  readonly levelId: string;
}): JSX.Element {
  const { t } = useI18n();
  const identity = useSessionIdentity();
  const [target, setTarget] = useState('');
  const [findings, setFindings] = useState<readonly Finding[]>([]);
  const [notices, setNotices] = useState<readonly FormNotice[]>([]);
  const [done, setDone] = useState(false);

  const others = useMemo(
    () => levelsOfSession(session.state).levels.filter(l => l.id !== levelId),
    [session.state, levelId],
  );

  function run(): void {
    void (async () => {
      setDone(false);
      const out = reportLevel(session.state, { sourceLevelId: levelId, targetLevelId: target },
        { orgId: identity.orgId, timestamp: session.now(), newId: session.newId });
      setNotices(out.notices);
      if (!out.ok) { setFindings(out.findings); return; }
      setFindings(out.warnings);
      if (await session.write(out.value)) setDone(true);
    })();
  }

  return (
    <Panel title={t('conception.report.panel')} note={t('conception.report.note')}>
      {others.length === 0 ? <StateBanner severity="info" message={t('conception.report.single')} /> : (
        <div style={{ display: 'grid', gap: SPACE.md }}>
          <div style={{ display: 'flex', gap: SPACE.md, alignItems: 'end', flexWrap: 'wrap' }}>
            <SelectField label={t('conception.report.target')} value={target} placeholder={t('conception.report.choose')}
              options={others.map(l => ({ value: l.id, label: l.name }))} onChange={setTarget} />
            <Button rank="primary" onClick={run} disabled={target === ''}>{t('conception.report.run')}</Button>
          </div>
          <FindingList findings={findings} empty="" />
          <NoticeList notices={notices} />
          {done && <StateBanner severity="valid" message={t('conception.report.done')} />}
        </div>
      )}
    </Panel>
  );
}
