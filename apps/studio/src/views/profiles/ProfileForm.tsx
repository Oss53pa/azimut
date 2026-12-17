import { type JSX, useState } from 'react';
import {
  asList, declareProfileCommand, updateProfileCommand, withdrawProfileCommand, type TravelProfile,
} from '@azimut/core-model';
import { useSiteData } from '../../context/useSiteData.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Panel, TextField, Button, StateBanner, Dialog, SPACE, TEXT } from '../../components/ui/index.js';
import { Note } from '../../app/templates/index.js';
import { useCommandWrite } from '../../state/use-command-write.js';
import { FindingList } from '../message-schedule/FindingList.js';
import { NoticeList } from '../message-schedule/NoticeList.js';
import { ProfileFields, type ProfileFieldValues } from './ProfileFields.js';

type ProfileFormProps = {
  /** Le profil modifié, ou `null` pour en déclarer un. */
  readonly profile: TravelProfile | null;
  /** Le profil que le registre a sélectionné, pour passer à sa modification. */
  readonly selected: TravelProfile | null;
  readonly onEdit: (profile: TravelProfile) => void;
  readonly onNew: () => void;
};

const EMPTY: ProfileFieldValues = { name: '', excluded: [], accessible: false, hours: false };

function valuesOf(profile: TravelProfile | null): ProfileFieldValues {
  return profile === null ? EMPTY : {
    name: profile.name, excluded: profile.excluded_edge_kinds,
    accessible: profile.require_accessible, hours: profile.honor_hours,
  };
}

/**
 * T-1.9 — déclarer, modifier ou retirer un profil de parcours. Chaque geste
 * part en commande sur `travel_profile` (module 03), puis le site se relit.
 * La base refuse ce que le formulaire refuse (0109, 0110) : la saisie ici n'est
 * qu'une aide. Le code d'un profil se choisit à la déclaration et ne change
 * plus ; un retrait se confirme.
 *
 * Sans base configurée, le formulaire est inactif et le dit : rien n'est
 * simulé en mémoire.
 */
export function ProfileForm({ profile, selected, onEdit, onNew }: ProfileFormProps): JSX.Element {
  const site = useSiteData();
  const { t } = useI18n();
  const write = useCommandWrite();
  const { readonly, busy, findings, notices, done } = write;
  const [key, setKey] = useState('');
  const [values, setValues] = useState<ProfileFieldValues>(() => valuesOf(profile));
  const [confirming, setConfirming] = useState(false);
  // Le refus d'un retrait ne dit pas sa cause (A6.1) : le formulaire nomme la seule que le modèle connaisse.
  const [withdrawRefused, setWithdrawRefused] = useState(false);

  const now = (): string => new Date().toISOString();
  function submit(): void {
    setWithdrawRefused(false);
    if (profile === null) {
      const outcome = declareProfileCommand(site, {
        key, name: values.name, excludedKinds: values.excluded, requireAccessible: values.accessible, honorHours: values.hours,
      }, { newId: () => crypto.randomUUID(), timestamp: now() });
      void write.send(asList(outcome), 'conception.profiles.form.done').then(ok => {
        if (ok) { setKey(''); setValues(EMPTY); }
      });
      return;
    }
    const outcome = updateProfileCommand(profile, {
      name: values.name, excludedKinds: values.excluded, requireAccessible: values.accessible, honorHours: values.hours,
    }, now());
    void write.send(asList(outcome), 'conception.profiles.form.saved');
  }

  function withdraw(): void {
    if (profile === null) return;
    setConfirming(false);
    void write.send(asList(withdrawProfileCommand(profile, now())), 'conception.profiles.form.withdrawn').then(ok => {
      setWithdrawRefused(!ok);
      if (ok) onNew();
    });
  }

  const inactive = readonly || busy;
  const switchTo = profile === null
    ? (selected === null ? null : (
      <Button rank="quiet" onClick={() => { onEdit(selected); }}>
        {t('conception.profiles.form.to_edit', { key: selected.key })}
      </Button>
    ))
    : <Button rank="quiet" onClick={onNew}>{t('conception.profiles.form.to_new')}</Button>;
  return (
    <Panel title={profile === null ? t('conception.profiles.form.panel') : t('conception.profiles.form.panel.edit', { key: profile.key })}>
      <div style={{ display: 'grid', gap: SPACE.md }}>
        {switchTo !== null && <div>{switchTo}</div>}
        {readonly && <StateBanner severity="info" message={t('conception.profiles.form.readonly')} />}
        {done !== null && <StateBanner severity="valid" message={t(done)} />}
        {profile === null ? (
          <TextField
            label={t('conception.profiles.form.key')}
            value={key}
            onChange={setKey}
            hint={t('conception.profiles.form.key.hint')}
            disabled={inactive}
          />
        ) : (
          <TextField
            label={t('conception.profiles.form.key')}
            value={profile.key}
            onChange={() => undefined}
            hint={t('conception.profiles.form.key.fixed')}
            disabled
          />
        )}
        <ProfileFields values={values} onChange={setValues} disabled={inactive} />
        <FindingList findings={findings} empty="" />
        <NoticeList notices={notices} />
        {withdrawRefused && <StateBanner severity="warning" message={t('conception.profiles.form.withdraw.refused')} />}
        <div style={{ display: 'flex', gap: SPACE.sm, flexWrap: 'wrap' }}>
          <Button rank="primary" onClick={submit} disabled={inactive}>
            {profile === null ? t('conception.profiles.form.submit') : t('conception.profiles.form.save')}
          </Button>
          {profile !== null && (
            <Button rank="secondary" onClick={() => { setConfirming(true); }} disabled={inactive}>
              {t('conception.profiles.form.withdraw')}
            </Button>
          )}
        </div>
        <Note>{t('conception.profiles.form.weights')}</Note>
      </div>
      {confirming && profile !== null && (
        <Dialog
          title={t('conception.profiles.form.withdraw.title', { key: profile.key })}
          onClose={() => { setConfirming(false); }}
          actions={(
            <>
              <Button rank="secondary" onClick={() => { setConfirming(false); }}>{t('conception.profiles.form.cancel')}</Button>
              <Button rank="primary" onClick={withdraw}>{t('conception.profiles.form.withdraw.confirm')}</Button>
            </>
          )}
        >
          <p style={{ margin: 0, fontSize: TEXT.small }}>{t('conception.profiles.form.withdraw.body')}</p>
        </Dialog>
      )}
    </Panel>
  );
}
