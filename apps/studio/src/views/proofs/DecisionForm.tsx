import { type JSX, useContext, useState } from 'react';
import { codePointCompare } from '@azimut/core-model';
import { useSiteData } from '../../context/useSiteData.js';
import { useSiteReload } from '../../context/useSiteReload.js';
import { ObjectLockContext } from '../../context/object-lock.js';
import { useSessionIdentity } from '../../auth/identity.js';
import { useI18n } from '../../i18n/useI18n.js';
import { SelectField, TextField, Button, StateBanner, SPACE, type Option } from '../../components/ui/index.js';
import { DECISION_COMMENT_MAX, decideProof, decisionIsValid, type DecisionOutcome } from '../../state/proof-decision.js';

const OUTCOME = {
  recorded: { key: 'proofs.decision.recorded', severity: 'valid' },
  invalid: { key: 'proofs.decision.invalid', severity: 'blocking' },
  no_proof: { key: 'proofs.decision.noproof', severity: 'blocking' },
  refused: { key: 'proofs.decision.refused', severity: 'blocking' },
} as const satisfies Record<DecisionOutcome, { key: string; severity: 'valid' | 'blocking' }>;

/**
 * T-2.14, D9.1 — approuver une version en revue, ou la rejeter avec son
 * motif. Proposé au seul représentant du maître d'ouvrage ; la base le
 * vérifie de nouveau, signe le contenu en revue et fait la transition.
 */
export function DecisionForm(): JSX.Element | null {
  const site = useSiteData();
  const reload = useSiteReload();
  const config = useContext(ObjectLockContext);
  const { orgId, actor } = useSessionIdentity();
  const { t } = useI18n();
  const [versionId, setVersionId] = useState('');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<DecisionOutcome | null>(null);

  if (actor !== 'owner_rep' || config === null) return null;

  const codes = new Map(site.supports.map(s => [s.id, s.code ?? s.id]));
  const options: readonly Option[] = site.support_versions
    .filter(v => v.state === 'in_review')
    .map(v => ({ value: v.id, label: `${codes.get(v.support_id) ?? v.support_id} · v${String(v.version)}` }))
    .sort((a, b) => codePointCompare(a.label, b.label));

  function decide(decision: 'approved' | 'rejected'): void {
    if (config === null) return;
    setBusy(true);
    setOutcome(null);
    void decideProof(config, { orgId, versionId, decision, comment }).then(result => {
      setBusy(false);
      setOutcome(result);
      if (result === 'recorded') { setVersionId(''); setComment(''); reload(); }
    });
  }

  const ready = versionId !== '' && !busy;
  const rejectable = decisionIsValid({ orgId, versionId, decision: 'rejected', comment });

  return (
    <section style={{ padding: '12px 16px', display: 'grid', gap: SPACE.md }}>
      <SelectField
        label={t('proofs.decision.version')}
        value={versionId}
        options={options}
        onChange={setVersionId}
        placeholder={t('proofs.decision.version.placeholder')}
        disabled={busy || options.length === 0}
      />
      <TextField
        label={t('proofs.decision.comment')}
        value={comment}
        onChange={setComment}
        maxLength={DECISION_COMMENT_MAX}
        hint={t('proofs.decision.comment.hint')}
        disabled={busy}
      />
      {outcome !== null && (
        <StateBanner severity={OUTCOME[outcome].severity} message={t(OUTCOME[outcome].key)} />
      )}
      <div style={{ display: 'flex', gap: SPACE.sm }}>
        <Button rank="primary" onClick={() => { decide('approved'); }} disabled={!ready}>
          {t('proofs.decision.approve')}
        </Button>
        <Button rank="secondary" onClick={() => { decide('rejected'); }} disabled={!ready || !rejectable}>
          {t('proofs.decision.reject')}
        </Button>
      </div>
    </section>
  );
}
