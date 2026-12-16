// Lot 4 de l'audit (A6.3) : catalogue des colonnes, partie 03.
// Reproduit le catalogue de la base migrée ; `input-catalogue.db.test.ts`
// le vérifie et sait le réécrire (AZIMUT_WRITE_INPUT_CATALOGUE).
import type { TableColumns } from './column-spec.js';

export const INPUT_COLUMNS_03: Readonly<Record<string, TableColumns>> = {
  work_order: { id: 'uuid', org_id: 'uuid', site_id: 'uuid', scope: '?json', currency: 'text', state: '=draft|issued|in_progress|done|cancelled', created_at: 'ts', closed_at: '?ts', estimated_cost_minor: '?int' },
  zone: { id: 'uuid', org_id: 'uuid', level_id: 'uuid', name: 'text', kind: '=commercial|food|service|technical|parking|outdoor', created_at: 'ts', updated_at: 'ts', footprint_ids: 'json' },
};
