import { type JSX } from 'react';
import type { ViewId } from '../views.js';
import { ModuleOutlineView } from './ModuleOutlineView.js';

type DeliverablesViewProps = {
  readonly onNavigate: (view: ViewId) => void;
};

/**
 * Module 14 — restitutions. Les pièces s'exportent déjà module par module ;
 * aucun moteur ne les assemble en dossier client, dossier fabricant ou
 * rapport. L'écran mène aux exports qui existent et nomme le reste.
 */
export function DeliverablesView({ onNavigate }: DeliverablesViewProps): JSX.Element {
  return (
    <ModuleOutlineView
      moduleNumber="14"
      available={[
        { labelKey: 'shell.nav.item.proofs', noteKey: 'deliverables.deliverables.available.proofs', view: 'proofs' },
        { labelKey: 'shell.module.02.name', noteKey: 'deliverables.deliverables.available.messages', view: 'message-schedule' },
        { labelKey: 'shell.nav.item.checks', noteKey: 'deliverables.deliverables.available.checks', view: 'checks' },
      ]}
      planned={[
        'deliverables.deliverables.planned.client',
        'deliverables.deliverables.planned.manufacturer',
        'deliverables.deliverables.planned.report',
        'deliverables.deliverables.planned.compose',
        'deliverables.deliverables.planned.pieces',
      ]}
      noteKey="deliverables.deliverables.note"
      onNavigate={onNavigate}
    />
  );
}
