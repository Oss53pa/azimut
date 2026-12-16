import { type JSX, useState } from 'react';
import {
  asList, declareBlockCommand, updateFreeTextCommand, withdrawBlockCommand,
  faceLangs, readFreeTexts, isEnterableBlockKind, faceTemplate, templateSlots, fitsSlot,
  type ContentBlockInstance, type FreeTexts, type SupportFace,
} from '@azimut/core-model';
import { useSiteData } from '../../context/useSiteData.js';
import { useI18n } from '../../i18n/useI18n.js';
import type { UiMessageKey } from '../../i18n/messages.js';
import {
  SelectField,
  TextField,
  Button,
  StateBanner,
  SPACE,
  TEXT,
  LABEL_STYLE,
  type Option,
} from '../../components/ui/index.js';
import { Note } from '../../app/templates/index.js';
import { blockChangedUnder } from './draft-base.js';
import { useEditLock } from '../../state/use-edit-lock.js';
import { FindingList } from '../message-schedule/FindingList.js';
import type { CommandWrite } from '../../state/use-command-write.js';
import { codePointCompare } from '@azimut/core-model';

const KNOWN_KINDS: ReadonlySet<string> = new Set(['free', 'legend', 'map', 'resolved', 'pictogram']);

/** E1.4, contexte 3 : seul le bloc `free` se saisit sur une face. */
const KIND = 'free';

type FaceBlocksProps = {
  readonly face: SupportFace;
  readonly write: CommandWrite;
};

function TextFields({ langs, texts, onChange, disabled }: {
  readonly langs: readonly string[];
  readonly texts: FreeTexts;
  readonly onChange: (texts: FreeTexts) => void;
  readonly disabled: boolean;
}): JSX.Element {
  const { t } = useI18n();
  return (
    <>
      {langs.map(lang => (
        <TextField
          key={lang}
          label={t('conception.faceblocks.text.label', { lang })}
          value={texts[lang] ?? ''}
          onChange={value => { onChange({ ...texts, [lang]: value }); }}
          disabled={disabled}
        />
      ))}
    </>
  );
}

/**
 * D8.3 et E1.4 — les blocs d'une face déclarée : ajouter un bloc libre,
 * réécrire son texte, le retirer. Les blocs venus du gabarit ou
 * des plans muraux se lisent ici sans se saisir.
 */
export function FaceBlocks({ face, write }: FaceBlocksProps): JSX.Element {
  const site = useSiteData();
  const { t } = useI18n();
  const langs = faceLangs(site, face);
  const [slot, setSlot] = useState('');
  const [texts, setTexts] = useState<FreeTexts>({});
  // S6.6c — le bloc tel qu'il était au début de la saisie : c'est lui que la
  // commande donne pour état antérieur, non le bloc relu.
  const [editing, setEditing] = useState<{
    readonly id: string; readonly base: ContentBlockInstance; readonly texts: FreeTexts;
  } | null>(null);
  const inactive = write.readonly || write.busy;
  // S6.4 — réécrire un texte libre verrouille son bloc pour les autres, le
  // temps de la saisie ; tenu par un autre, la saisie est abandonnée.
  // La cible est le dernier bloc touché, et non le bloc en saisie : après un
  // refus, la saisie est abandonnée et le refus doit rester lisible.
  const [touched, setTouched] = useState<string | null>(null);
  const lock = useEditLock(touched === null ? null : { table: 'support_content_block', id: touched },
    editing !== null && editing.id === touched, () => { setEditing(null); });

  const blocks = site.content_blocks
    .filter(b => b.face_id === face.id)
    .sort((a, b) => a.block_index - b.block_index || codePointCompare(a.id, b.id));
  const kindLabel = (k: string): string => (KNOWN_KINDS.has(k) ? t(`conception.faceblocks.kind.${k}` as UiMessageKey) : k);
  const now = (): string => new Date().toISOString();

  // D8.3 — les emplacements du gabarit que ce type de bloc peut remplir, libres.
  const support = site.supports.find(s => s.id === face.support_id);
  const template = support === undefined ? null : faceTemplate(site, support, face.face_index);
  const taken = new Set(blocks.map(b => b.block_index));
  const slotOptions: readonly Option[] = template === null ? [] : [
    { value: '', label: t('conception.faceblocks.slot.first') },
    ...templateSlots(template)
      .map((_, index) => index)
      .filter(index => fitsSlot(template, { kind: KIND, block_index: index }) && !taken.has(index))
      .map(index => ({ value: String(index), label: t('conception.faceblocks.slot.option', { index }) })),
  ];

  function add(): void {
    const outcome = declareBlockCommand(site, face, KIND, texts, {
      newId: () => crypto.randomUUID(), timestamp: now(),
    }, slot === '' ? undefined : Number(slot));
    void write.send(asList(outcome), 'conception.faceblocks.added').then(ok => { if (ok) { setTexts({}); setSlot(''); } });
  }

  function save(base: ContentBlockInstance, next: FreeTexts): void {
    void write.send(asList(updateFreeTextCommand(site, face, base, next, now())), 'conception.faceblocks.saved')
      .then(ok => { if (ok) setEditing(null); });
  }

  const summary = (b: ContentBlockInstance): string => {
    if (!isEnterableBlockKind(b.kind)) return t('conception.faceblocks.fixed');
    const read = readFreeTexts(b);
    return langs.map(l => read[l]).filter((v): v is string => v !== undefined).join(' · ');
  };

  return (
    <section style={{ padding: '12px 16px', display: 'grid', gap: SPACE.sm }} aria-label={t('conception.faceblocks.title')}>
      <h3 style={{ ...LABEL_STYLE, margin: 0 }}>{t('conception.faceblocks.title')}</h3>
      <FindingList findings={lock.findings} empty="" />
      {blocks.length === 0 && <p style={{ margin: 0, fontSize: TEXT.small, color: 'var(--text-muted)' }}>{t('conception.faceblocks.none')}</p>}
      {blocks.map(b => (
        <div key={b.id} style={{ display: 'grid', gap: SPACE.xs }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: SPACE.sm }}>
            <span style={{ fontSize: TEXT.small }}>{t('conception.faceblocks.item', { index: b.block_index, kind: kindLabel(b.kind) })}</span>
            {isEnterableBlockKind(b.kind) && (
              <span style={{ display: 'flex', gap: SPACE.xs }}>
                {editing?.id !== b.id && (
                  <Button rank="quiet" disabled={inactive} onClick={() => { write.clear(); setTouched(b.id); setEditing({ id: b.id, base: b, texts: readFreeTexts(b) }); }}>
                    {t('conception.faceblocks.edit')}
                  </Button>
                )}
                <Button
                  rank="quiet"
                  disabled={inactive}
                  onClick={() => { void write.send(asList(withdrawBlockCommand(b, now())), 'conception.faceblocks.withdrawn'); }}
                >
                  {t('conception.faceblocks.withdraw')}
                </Button>
              </span>
            )}
          </div>
          {editing?.id === b.id
            ? (
              <div style={{ display: 'grid', gap: SPACE.sm }}>
                {blockChangedUnder(editing.base, b) && (
                  <StateBanner severity="warning" message={t('conception.faceblocks.changed')}>
                    <Button rank="secondary" onClick={() => { write.clear(); setTouched(b.id); setEditing({ id: b.id, base: b, texts: readFreeTexts(b) }); }}>
                      {t('conception.faceblocks.restart')}
                    </Button>
                  </StateBanner>
                )}
                <TextFields langs={langs} texts={editing.texts} onChange={next => { setEditing({ ...editing, texts: next }); }} disabled={inactive} />
                <span style={{ display: 'flex', gap: SPACE.xs }}>
                  <Button rank="secondary" disabled={inactive} onClick={() => { save(editing.base, editing.texts); }}>{t('conception.faceblocks.save')}</Button>
                  <Button rank="quiet" onClick={() => { setEditing(null); }}>{t('conception.faceblocks.cancel')}</Button>
                </span>
              </div>
            )
            : summary(b) !== '' && <span style={{ fontSize: TEXT.micro, color: 'var(--text-muted)' }}>{summary(b)}</span>}
        </div>
      ))}
      <h3 style={{ ...LABEL_STYLE, margin: `${String(SPACE.sm)}px 0 0` }}>{t('conception.faceblocks.add.title')}</h3>
      {template !== null && (
        <SelectField label={t('conception.faceblocks.slot')} value={slot} options={slotOptions} onChange={setSlot} disabled={inactive} />
      )}
      <TextFields langs={langs} texts={texts} onChange={setTexts} disabled={inactive} />
      <div>
        <Button rank="secondary" onClick={add} disabled={inactive}>{t('conception.faceblocks.add.submit')}</Button>
      </div>
      <Note>{t('conception.faceblocks.note')}</Note>
    </section>
  );
}
