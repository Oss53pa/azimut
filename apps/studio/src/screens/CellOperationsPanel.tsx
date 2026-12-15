import { type JSX, useMemo, useState } from 'react';
import type { EntityCommand, Finding, FormNotice, FormOutcome } from '@azimut/core-model';
import { useI18n } from '../i18n/useI18n.js';
import type { UiMessageKey } from '../i18n/messages.js';
import { useSessionIdentity } from '../auth/identity.js';
import { Button, NumericField, Panel, SelectField, StateBanner, TextField } from '../components/ui/index.js';
import { SPACE } from '../components/ui/tokens.js';
import { FindingList } from '../views/message-schedule/FindingList.js';
import { NoticeList } from '../views/message-schedule/NoticeList.js';
import { footprintsOfLevel } from '../state/session-scope.js';
import { divideFootprint, fuseFootprints, partitionFromAxis } from '../state/cell-operations.js';
import type { TrancheSession } from '../app/useTrancheSession.js';

/**
 * E7.2 et T-1.2c — division et fusion de cellules dans l'atelier des
 * empreintes. La coupe se saisit par deux points, en mètres : la saisie
 * numérique est la plus précise et la seule accessible au clavier, selon
 * M3 (partie M). La règle des attributs est dans `state/cell-operations.ts`.
 */
type Cut = { readonly ax: number | null; readonly ay: number | null; readonly bx: number | null; readonly by: number | null };
const NO_CUT: Cut = { ax: null, ay: null, bx: null, by: null };
const ROW = { border: 0, margin: 0, padding: 0, display: 'flex', gap: SPACE.md, alignItems: 'end', flexWrap: 'wrap' } as const;

export function CellOperationsPanel({ session, levelId }: {
  readonly session: TrancheSession;
  readonly levelId: string;
}): JSX.Element {
  const { t } = useI18n();
  const identity = useSessionIdentity();
  const [target, setTarget] = useState('');
  const [cut, setCut] = useState<Cut>(NO_CUT);
  const [newCode, setNewCode] = useState('');
  const [keep, setKeep] = useState('');
  const [absorb, setAbsorb] = useState('');
  const [axis, setAxis] = useState<Cut>(NO_CUT);
  const [thickness, setThickness] = useState<number | null>(null);
  const [findings, setFindings] = useState<readonly Finding[]>([]);
  const [notices, setNotices] = useState<readonly FormNotice[]>([]);
  const [done, setDone] = useState<UiMessageKey | null>(null);

  const coded = useMemo(
    () => footprintsOfLevel(session.state, levelId).filter(f => (f.unit_code ?? '') !== ''),
    [session.state, levelId],
  );
  const options = coded.map(f => ({ value: f.id, label: f.unit_code ?? f.id }));
  const write = () => ({ orgId: identity.orgId, levelId, timestamp: session.now(), newId: session.newId });

  function run(outcome: FormOutcome<readonly EntityCommand[]>, success: UiMessageKey, reset: () => void): void {
    void (async () => {
      setDone(null);
      setNotices(outcome.notices);
      if (!outcome.ok) { setFindings(outcome.findings); return; }
      setFindings(outcome.warnings);
      if (await session.write(outcome.value)) { setDone(success); reset(); }
    })();
  }

  function divide(): void {
    const { ax, ay, bx, by } = cut;
    if (ax === null || ay === null || bx === null || by === null) return;
    run(divideFootprint(session.state, {
      footprintId: target, cutA: { x_m: ax, y_m: ay }, cutB: { x_m: bx, y_m: by }, newCode,
    }, write()), 'cellop.divide.done', () => { setNewCode(''); setCut(NO_CUT); });
  }

  function fuse(): void {
    run(fuseFootprints(session.state, { keepId: keep, absorbId: absorb }, write()), 'cellop.fuse.done', () => {
      setKeep(''); setAbsorb('');
    });
  }

  function partition(): void {
    const { ax, ay, bx, by } = axis;
    if (ax === null || ay === null || bx === null || by === null) return;
    run(partitionFromAxis(session.state, {
      start: { x_m: ax, y_m: ay }, end: { x_m: bx, y_m: by }, thickness_m: thickness,
    }, write()), 'cellop.partition.done', () => { setAxis(NO_CUT); });
  }

  const point = (field: keyof Cut, label: UiMessageKey): JSX.Element => (
    <NumericField
      label={t(label)} unit={t('unit.metre')} step={0.01} value={cut[field]} disabled={target === ''}
      onChange={value => { setCut(c => ({ ...c, [field]: value })); }}
    />
  );
  const axisPoint = (field: keyof Cut, label: UiMessageKey): JSX.Element => (
    <NumericField
      label={t(label)} unit={t('unit.metre')} step={0.01} value={axis[field]}
      onChange={value => { setAxis(c => ({ ...c, [field]: value })); }}
    />
  );
  const cutReady = target !== '' && Object.values(cut).every(v => v !== null);
  const axisReady = Object.values(axis).every(v => v !== null);

  return (
    <Panel title={t('cellop.panel')} note={t('cellop.note')}>
      <div style={{ display: 'grid', gap: SPACE.lg }}>
        {coded.length === 0 ? <StateBanner severity="info" message={t('cellop.none')} /> : (
          <>
            <fieldset style={ROW}>
              <legend>{t('cellop.divide.title')}</legend>
              <SelectField label={t('cellop.divide.footprint')} value={target} placeholder={t('cellop.choose')} options={options}
                onChange={setTarget} />
              {point('ax', 'cellop.divide.ax')}
              {point('ay', 'cellop.divide.ay')}
              {point('bx', 'cellop.divide.bx')}
              {point('by', 'cellop.divide.by')}
              <TextField label={t('cellop.divide.code')} value={newCode} maxLength={20} disabled={target === ''} onChange={setNewCode} />
              <Button rank="primary" onClick={divide} disabled={!cutReady}>{t('cellop.divide.run')}</Button>
            </fieldset>
            <fieldset style={ROW}>
              <legend>{t('cellop.fuse.title')}</legend>
              <SelectField label={t('cellop.fuse.keep')} value={keep} placeholder={t('cellop.choose')} options={options} onChange={setKeep} />
              <SelectField label={t('cellop.fuse.absorb')} value={absorb} placeholder={t('cellop.choose')} options={options} onChange={setAbsorb} />
              <Button rank="primary" onClick={fuse} disabled={keep === '' || absorb === ''}>{t('cellop.fuse.run')}</Button>
            </fieldset>
          </>
        )}
        <fieldset style={ROW}>
          <legend>{t('cellop.partition.title')}</legend>
          {axisPoint('ax', 'cellop.partition.ax')}
          {axisPoint('ay', 'cellop.partition.ay')}
          {axisPoint('bx', 'cellop.partition.bx')}
          {axisPoint('by', 'cellop.partition.by')}
          <NumericField label={t('cellop.partition.thickness')} unit={t('unit.metre')} step={0.01} min={0} value={thickness}
            onChange={setThickness} />
          <Button rank="primary" onClick={partition} disabled={!axisReady}>{t('cellop.partition.run')}</Button>
        </fieldset>
        <FindingList findings={findings} empty="" />
        <NoticeList notices={notices} />
        {done !== null && <StateBanner severity="valid" message={t(done)} />}
      </div>
    </Panel>
  );
}
