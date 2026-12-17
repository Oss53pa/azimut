/**
 * D12.1 — Studio UI message catalogue.
 *
 * No interface text is written inside a component: components reference keys
 * only. Key convention: `domain.screen.element`, lowercase segments separated
 * by dots. The active-language list is site data (D12.1); the two active
 * languages are `fr` and `en`.
 *
 * The catalogue is assembled from fragments under `messages/` so that no file
 * carries the whole dictionary. Each fragment types its English table against
 * its French one, so a missing translation fails to compile there; the parity
 * test then guards the assembled tables against empty strings.
 */
import { CHROME_FR, CHROME_EN } from './messages/chrome.js';
import { VIEWS_FR, VIEWS_EN } from './messages/views.js';
import { EDITOR_FR, EDITOR_EN } from './messages/editor.js';
import { MODULES_FR, MODULES_EN } from './messages/modules.js';
import { WAYFINDING_FR, WAYFINDING_EN } from './messages/wayfinding.js';
import { FOUNDATION_FR, FOUNDATION_EN } from './messages/foundation.js';
import { COMMERCE_FR, COMMERCE_EN } from './messages/commerce.js';
import { PRODUCTION_FR, PRODUCTION_EN } from './messages/production.js';
import { DIRECTION_FR, DIRECTION_EN } from './messages/direction.js';
import { SIGNAGE_FR, SIGNAGE_EN } from './messages/signage.js';
import { CATALOGUE_FR, CATALOGUE_EN } from './messages/catalogue.js';
import { DATA_SOURCE_FR, DATA_SOURCE_EN } from './messages/data-source.js';
import { WORKSHOP_SCREENS_FR, WORKSHOP_SCREENS_EN } from './messages/workshop-screens.js';
import { WORKSHOP_STRUCTURE_FR, WORKSHOP_STRUCTURE_EN } from './messages/workshop-structure.js';
import { SESSION_FR, SESSION_EN } from './messages/session.js';
import { INK_FR, INK_EN } from './messages/ink.js';
import { MESSAGE_TABLE_FR, MESSAGE_TABLE_EN } from './messages/message-table.js';
import { REVIEW_FR, REVIEW_EN } from './messages/review.js';
import { ROUTE_FR, ROUTE_EN } from './messages/route.js';
import { SHELL_FR, SHELL_EN } from './messages/shell.js';
import { REGISTER_FR, REGISTER_EN } from './messages/register.js';
import { WAYFINDING_REGISTER_FR, WAYFINDING_REGISTER_EN } from './messages/wayfinding-register.js';
import { FLOWS_REGISTER_FR, FLOWS_REGISTER_EN } from './messages/flows-register.js';
import { PROFILE_FORM_FR, PROFILE_FORM_EN } from './messages/profile-form.js';
import { SIGNAGE_REGISTER_FR, SIGNAGE_REGISTER_EN } from './messages/signage-register.js';
import { COMMERCE_REGISTER_FR, COMMERCE_REGISTER_EN } from './messages/commerce-register.js';
import { TENANT_REGISTER_FR, TENANT_REGISTER_EN } from './messages/tenant-register.js';
import { PRODUCTION_REGISTER_FR, PRODUCTION_REGISTER_EN } from './messages/production-register.js';
import { OPERATIONS_REGISTER_FR, OPERATIONS_REGISTER_EN } from './messages/operations-register.js';
import { BUDGET_REGISTER_FR, BUDGET_REGISTER_EN } from './messages/budget-register.js';
import { WAYFINDING_REGISTRY_FR, WAYFINDING_REGISTRY_EN } from './messages/wayfinding-registry.js';
import { SUPPORT_TYPOLOGY_FR, SUPPORT_TYPOLOGY_EN } from './messages/support-typology.js';
import { SIGNAGE_CHARTER_FR, SIGNAGE_CHARTER_EN } from './messages/signage-charter.js';
import { OPERATIONS_MAINTENANCE_FR, OPERATIONS_MAINTENANCE_EN } from './messages/operations-maintenance.js';
import { PRODUCTION_DATA_FR, PRODUCTION_DATA_EN } from './messages/production-data.js';
import { CLOSURES_FR, CLOSURES_EN } from './messages/closures.js';
import { CLIENTS_FR, CLIENTS_EN } from './messages/clients.js';
import { AUTH_FR, AUTH_EN } from './messages/auth.js';
import { ACCOUNTS_FR, ACCOUNTS_EN } from './messages/accounts.js';
import { FORM_NOTICES_FR, FORM_NOTICES_EN } from './messages/form-notices.js';
import { SUPPORT_FACES_FR, SUPPORT_FACES_EN } from './messages/support-faces.js';
import { FACE_BLOCKS_FR, FACE_BLOCKS_EN } from './messages/face-blocks.js';
import { SYNC_STATUS_FR, SYNC_STATUS_EN } from './messages/sync-status.js';
import { PRESENCE_FR, PRESENCE_EN } from './messages/presence.js';
import { PROPAGATION_FR, PROPAGATION_EN } from './messages/propagation.js';
import { SERVICE_VALIDATION_FR, SERVICE_VALIDATION_EN } from './messages/service-validation.js';
import { PROOF_ISSUE_FR, PROOF_ISSUE_EN } from './messages/proof-issue.js';
import { UNDO_CONFLICT_FR, UNDO_CONFLICT_EN } from './messages/undo-conflict.js';
import { DECORATION_STORE_FR, DECORATION_STORE_EN } from './messages/decoration-store.js';
import { CARNET_IMPORT_FR, CARNET_IMPORT_EN } from './messages/carnet-import.js';
import { VOLUME_FR, VOLUME_EN } from './messages/volume.js';
import { CELL_OPERATIONS_FR, CELL_OPERATIONS_EN } from './messages/cell-operations.js';
import { LEVEL_REPORT_FR, LEVEL_REPORT_EN } from './messages/level-report.js';
import { DIMENSIONS_FR, DIMENSIONS_EN } from './messages/dimensions.js';
import { F6_GALLERY_FR, F6_GALLERY_EN } from './messages/f6-gallery.js';

export const MESSAGES_FR = {
  ...CHROME_FR,
  ...VIEWS_FR,
  ...EDITOR_FR,
  ...MODULES_FR,
  ...WAYFINDING_FR,
  ...FOUNDATION_FR,
  ...COMMERCE_FR,
  ...PRODUCTION_FR,
  ...DIRECTION_FR,
  ...SIGNAGE_FR,
  ...CATALOGUE_FR,
  ...DATA_SOURCE_FR,
  ...WORKSHOP_SCREENS_FR,
  ...WORKSHOP_STRUCTURE_FR,
  ...SESSION_FR,
  ...INK_FR,
  ...MESSAGE_TABLE_FR,
  ...REVIEW_FR,
  ...ROUTE_FR,
  ...SHELL_FR,
  ...REGISTER_FR,
  ...WAYFINDING_REGISTER_FR,
  ...FLOWS_REGISTER_FR,
  ...PROFILE_FORM_FR,
  ...SIGNAGE_REGISTER_FR,
  ...COMMERCE_REGISTER_FR,
  ...TENANT_REGISTER_FR,
  ...PRODUCTION_REGISTER_FR,
  ...OPERATIONS_REGISTER_FR,
  ...BUDGET_REGISTER_FR,
  ...WAYFINDING_REGISTRY_FR,
  ...SUPPORT_TYPOLOGY_FR,
  ...SIGNAGE_CHARTER_FR,
  ...OPERATIONS_MAINTENANCE_FR,
  ...PRODUCTION_DATA_FR,
  ...CLOSURES_FR,
  ...CLIENTS_FR,
  ...AUTH_FR,
  ...ACCOUNTS_FR,
  ...FORM_NOTICES_FR,
  ...SUPPORT_FACES_FR,
  ...FACE_BLOCKS_FR,
  ...SYNC_STATUS_FR,
  ...PRESENCE_FR,
  ...PROPAGATION_FR,
  ...UNDO_CONFLICT_FR,
  ...DECORATION_STORE_FR,
  ...CARNET_IMPORT_FR,
  ...VOLUME_FR,
  ...CELL_OPERATIONS_FR,
  ...LEVEL_REPORT_FR,
  ...DIMENSIONS_FR,
  ...SERVICE_VALIDATION_FR,
  ...PROOF_ISSUE_FR,
  ...F6_GALLERY_FR,
} as const;

export type UiMessageKey = keyof typeof MESSAGES_FR;

export const MESSAGES_EN: Readonly<Record<UiMessageKey, string>> = {
  ...CHROME_EN,
  ...VIEWS_EN,
  ...EDITOR_EN,
  ...MODULES_EN,
  ...WAYFINDING_EN,
  ...FOUNDATION_EN,
  ...COMMERCE_EN,
  ...PRODUCTION_EN,
  ...DIRECTION_EN,
  ...SIGNAGE_EN,
  ...CATALOGUE_EN,
  ...DATA_SOURCE_EN,
  ...WORKSHOP_SCREENS_EN,
  ...WORKSHOP_STRUCTURE_EN,
  ...SESSION_EN,
  ...INK_EN,
  ...MESSAGE_TABLE_EN,
  ...REVIEW_EN,
  ...ROUTE_EN,
  ...SHELL_EN,
  ...REGISTER_EN,
  ...WAYFINDING_REGISTER_EN,
  ...FLOWS_REGISTER_EN,
  ...PROFILE_FORM_EN,
  ...SIGNAGE_REGISTER_EN,
  ...COMMERCE_REGISTER_EN,
  ...TENANT_REGISTER_EN,
  ...PRODUCTION_REGISTER_EN,
  ...OPERATIONS_REGISTER_EN,
  ...BUDGET_REGISTER_EN,
  ...WAYFINDING_REGISTRY_EN,
  ...SUPPORT_TYPOLOGY_EN,
  ...SIGNAGE_CHARTER_EN,
  ...OPERATIONS_MAINTENANCE_EN,
  ...PRODUCTION_DATA_EN,
  ...CLOSURES_EN,
  ...CLIENTS_EN,
  ...AUTH_EN,
  ...ACCOUNTS_EN,
  ...FORM_NOTICES_EN,
  ...SUPPORT_FACES_EN,
  ...FACE_BLOCKS_EN,
  ...SYNC_STATUS_EN,
  ...PRESENCE_EN,
  ...PROPAGATION_EN,
  ...UNDO_CONFLICT_EN,
  ...DECORATION_STORE_EN,
  ...CARNET_IMPORT_EN,
  ...VOLUME_EN,
  ...CELL_OPERATIONS_EN,
  ...LEVEL_REPORT_EN,
  ...DIMENSIONS_EN,
  ...SERVICE_VALIDATION_EN,
  ...PROOF_ISSUE_EN,
  ...F6_GALLERY_EN,
};

export const UI_MESSAGES: Readonly<Record<string, Readonly<Record<UiMessageKey, string>>>> = {
  fr: MESSAGES_FR,
  en: MESSAGES_EN,
};
