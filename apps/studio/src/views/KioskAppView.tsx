import { type JSX } from 'react';
import type { ViewId } from '../views.js';
import { ModuleOutlineView } from './ModuleOutlineView.js';

type KioskAppViewProps = {
  readonly onNavigate: (view: ViewId) => void;
};

/**
 * Module 13 — bornes et appli. Le paquet de borne et son exécutable existent
 * hors du studio ; les quatre écrans de la maquette (borne portrait, borne
 * paysage, téléphone, gestion) n'en ont aucun ici.
 */
export function KioskAppView({ onNavigate }: KioskAppViewProps): JSX.Element {
  return (
    <ModuleOutlineView
      moduleNumber="13"
      available={[
        { labelKey: 'shell.nav.item.destinations', noteKey: 'deliverables.kioskapp.available.destinations', view: 'destinations' },
        { labelKey: 'shell.nav.item.floorplans', noteKey: 'deliverables.kioskapp.available.floorplans', view: 'floor-plans' },
      ]}
      planned={[
        'deliverables.kioskapp.planned.portrait',
        'deliverables.kioskapp.planned.landscape',
        'deliverables.kioskapp.planned.phone',
        'deliverables.kioskapp.planned.fleet',
      ]}
      noteKey="deliverables.kioskapp.note"
      onNavigate={onNavigate}
    />
  );
}
