import { type JSX, useState } from 'react';
import { asList, codePointCompare, declareFaceCommand, updateFaceCommand, supportTypologyOf } from '@azimut/core-model';
import { useSiteData } from '../../context/useSiteData.js';
import { useI18n } from '../../i18n/useI18n.js';
import { SelectField, MultiChoice, Button, StateBanner, SPACE, type Option } from '../../components/ui/index.js';
import type { CommandWrite } from '../../state/use-command-write.js';
import { FindingList } from '../message-schedule/FindingList.js';
import { NoticeList } from '../message-schedule/NoticeList.js';
import type { FaceSlot } from './face-slots.js';
import { faceChangedUnder } from './draft-base.js';
import { useEditLock } from '../../state/use-edit-lock.js';

/** La valeur du sélecteur qui laisse la face suivre le gabarit de la typologie. */
const INHERITED = '';

type FaceFormProps = {
  readonly slot: FaceSlot;
  readonly write: CommandWrite;
};

/**
 * A5.6 — le gabarit et les langues d'une face, déclarée ou à déclarer. Monté
 * avec une clé par face : changer de face repart de ses valeurs en base.
 */
export function FaceForm({ slot, write }: FaceFormProps): JSX.Element {
  const site = useSiteData();
  const { t } = useI18n();
  const [template, setTemplate] = useState(slot.face?.template_key ?? INHERITED);
  const [langs, setLangs] = useState<readonly string[]>(slot.face?.langs ?? []);
  // S6.6c — la face sur laquelle le brouillon est parti : c'est elle que la
  // commande donne pour état antérieur, non la face relue.
  const [base, setBase] = useState(slot.face);
  const changed = faceChangedUnder(base, slot.face);
  // S6.4 — modifier une face déclarée la verrouille pour les autres, le temps
  // du geste ; tenue par un autre, le formulaire revient à la base.
  const editing = base !== undefined
    && (template !== (base.template_key ?? INHERITED) || JSON.stringify(langs) !== JSON.stringify(base.langs ?? []));
  const lock = useEditLock(base === undefined ? null : { table: 'support_face', id: base.id }, editing, () => { restart(); });

  function restart(): void {
    setBase(slot.face);
    setTemplate(slot.face?.template_key ?? INHERITED);
    setLangs(slot.face?.langs ?? []);
    write.clear();
  }

  // A5.6 — la face nomme un gabarit par sa clé (N4.2), comme la typologie :
  // ceux de la typologie du support d'abord, puis les autres gabarits du site.
  const typology = supportTypologyOf(site.support_types, slot.support);
  const keysOf = (own: boolean): readonly string[] => [...new Set(site.face_templates
    .filter(tpl => (tpl.support_type_key === typology?.key) === own)
    .map(tpl => tpl.name))].sort(codePointCompare);
  const ownKeys = keysOf(true);
  const offered = [...ownKeys, ...keysOf(false).filter(k => !ownKeys.includes(k))];
  const current = slot.face?.template_key;
  const templateOptions: readonly Option[] = [
    { value: INHERITED, label: t('conception.supportfaces.template.inherited') },
    ...offered.map(key => ({ value: key, label: key })),
    ...(current !== undefined && !offered.includes(current) ? [{ value: current, label: current }] : []),
  ];
  const langOptions: readonly Option[] = site.site.active_langs.map(l => ({ value: l, label: l }));
  const inactive = write.readonly || write.busy;

  function submit(): void {
    const draft = { template_key: template === INHERITED ? null : template, langs };
    const timestamp = new Date().toISOString();
    if (base === undefined) {
      const outcome = declareFaceCommand(site, slot.support.id, slot.faceIndex, draft, {
        newId: () => crypto.randomUUID(), timestamp,
      });
      void write.send(asList(outcome), 'conception.supportfaces.form.declared');
    } else {
      void write.send(asList(updateFaceCommand(site, base, draft, timestamp)), 'conception.supportfaces.form.saved');
    }
  }

  return (
    <section style={{ padding: '12px 16px', display: 'grid', gap: SPACE.md }}>
      <SelectField
        label={t('conception.supportfaces.form.template')}
        value={template}
        options={templateOptions}
        onChange={setTemplate}
        hint={t('conception.supportfaces.form.template.hint')}
        disabled={inactive}
      />
      <MultiChoice
        label={t('conception.supportfaces.form.langs')}
        options={langOptions}
        selected={langs}
        onChange={setLangs}
        hint={t('conception.supportfaces.form.langs.hint')}
        disabled={inactive}
      />
      {changed && (
        <StateBanner severity="warning" message={t('conception.supportfaces.form.changed')}>
          <Button rank="secondary" onClick={restart}>{t('conception.supportfaces.form.restart')}</Button>
        </StateBanner>
      )}
      <FindingList findings={[...lock.findings, ...write.findings]} empty="" />
      <NoticeList notices={write.notices} />
      <div>
        <Button rank="primary" onClick={submit} disabled={inactive}>
          {base === undefined ? t('conception.supportfaces.form.declare') : t('conception.supportfaces.form.save')}
        </Button>
      </div>
    </section>
  );
}
