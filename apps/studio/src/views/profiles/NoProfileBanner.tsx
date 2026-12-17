import { type JSX } from 'react';
import type { ViewId } from '../../views.js';
import { useI18n } from '../../i18n/useI18n.js';
import type { UiMessageKey } from '../../i18n/messages.js';
import { Button, StateBanner, SPACE } from '../../components/ui/index.js';

type NoProfileBannerProps = {
  readonly message: UiMessageKey;
  /** Absent, le bandeau se lit sans action. */
  readonly onNavigate?: ((view: ViewId) => void) | undefined;
};

/**
 * Un site sans profil de parcours : un avertissement, pas une anomalie. Le
 * code `GRAPH.PROFILE_NOT_ACCESSIBLE` qualifie un audit d'accessibilité
 * lancé sur un profil non accessible (D2), pas l'absence de profil.
 * L'action mène à l'écran Profils, où le profil se déclare (T-1.9).
 */
export function NoProfileBanner({ message, onNavigate }: NoProfileBannerProps): JSX.Element {
  const { t } = useI18n();
  return (
    <StateBanner severity="warning" message={t(message)}>
      {onNavigate !== undefined && (
        <div style={{ marginTop: SPACE.sm }}>
          <Button rank="quiet" onClick={() => { onNavigate('travel-profiles'); }}>
            {t('conception.profiles.declare')}
          </Button>
        </div>
      )}
    </StateBanner>
  );
}
