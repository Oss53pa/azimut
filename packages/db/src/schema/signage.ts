import { uuid, text, timestamp, integer, numeric, bigint, jsonb, boolean, index, unique } from 'drizzle-orm/pg-core';
import { azimut } from './azimut.js';
import { organization } from './org.js';
import { site } from './site.js';
import { node } from './graph.js';

// A5.6 : typologie de support (gabarit d'un modèle physique). Le support
// instancie une typologie ; les dimensions restent portées par l'instance.
export const supportTypology = azimut.table('support_typology', {
  id: uuid('id').primaryKey().defaultRandom(),
  org_id: uuid('org_id').notNull().references(() => organization.id, { onDelete: 'restrict' }),
  key: text('key').notNull(),
  name: text('name').notNull(),
  face_count: integer('face_count').notNull(),
  template_key: text('template_key'),
}, (t) => [
  index('idx_support_typology_org').on(t.org_id),
]);

/**
 * T-0.10 — les faces d'une typologie (0095, décision d'Oss53pa du 28 novembre
 * 2026) : un côté et une taille par défaut, en millimètres.
 */
export const supportTypologyFace = azimut.table('support_typology_face', {
  id: uuid('id').primaryKey().defaultRandom(),
  org_id: uuid('org_id').notNull().references(() => organization.id, { onDelete: 'restrict' }),
  typology_id: uuid('typology_id').notNull().references(() => supportTypology.id, { onDelete: 'cascade' }),
  side: text('side').notNull(),
  default_width_mm: integer('default_width_mm').notNull(),
  default_height_mm: integer('default_height_mm').notNull(),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('idx_support_typology_face_org').on(t.org_id),
]);

export const support = azimut.table('support', {
  id: uuid('id').primaryKey().defaultRandom(),
  org_id: uuid('org_id').notNull().references(() => organization.id, { onDelete: 'restrict' }),
  site_id: uuid('site_id').notNull().references(() => site.id, { onDelete: 'restrict' }),
  // A5.6 et N2.2 : code lisible, unique par site, propriété du module 02
  // (implantation, scission L0). Nullable tant que les supports déjà écrits
  // n'ont pas de code : le rendre requis transformerait des données (A2.2-7).
  code: text('code'),
  node_id: uuid('node_id').notNull().references(() => node.id, { onDelete: 'cascade' }),
  // A5.6 : typologie de l'instance. Additif, nullable — cf. migration 0015.
  typology_id: uuid('typology_id').references(() => supportTypology.id, { onDelete: 'set null' }),
  // Colonne de 0006 que A5.6 ne nomme pas ; facultative depuis 0093 (QI6),
  // rien ne l'écrit plus.
  kind: text('kind'),
  azimuth_deg: numeric('azimuth_deg').notNull().default('0'),
  height_m: numeric('height_m'),
  width_m: numeric('width_m'),
  // A5.6 : distance de lecture (formule de lisibilité) et registre (portée des
  // règles, durcissement safety). Additifs, nullables — cf. migration 0012.
  reading_distance_m: numeric('reading_distance_m'),
  registry: text('registry'),
  // A5.6 / D3.5 : contexte de lecture (interieur/exterieur), portée de la
  // lisibilité. Additif, nullable — cf. migration 0013.
  context: text('context'),
  // A5.6 : dimensions portées par l'instance (mm) et leur origine. Priment sur
  // le défaut de la typologie quand renseignées. Additifs — cf. migration 0014.
  width_mm: integer('width_mm'),
  height_mm: integer('height_mm'),
  dimensions_source: text('dimensions_source'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deleted_at: timestamp('deleted_at', { withTimezone: true }),
}, (t) => [
  index('idx_support_org').on(t.org_id),
]);

export const supportFace = azimut.table('support_face', {
  id: uuid('id').primaryKey().defaultRandom(),
  org_id: uuid('org_id').notNull().references(() => organization.id, { onDelete: 'restrict' }),
  support_id: uuid('support_id').notNull().references(() => support.id, { onDelete: 'cascade' }),
  // Héritée, facultative depuis 0049 : A5.6 identifie la face par `face_index`.
  side: text('side'),
  width_mm: numeric('width_mm'),
  height_mm: numeric('height_mm'),
  // A5.6 : identité de face par index, gabarit et langues. Additifs — cf.
  // migration 0016. `side` préexistant est laissé en place.
  face_index: integer('face_index'),
  template_key: text('template_key'),
  langs: jsonb('langs'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('idx_support_face_org').on(t.org_id),
]);

export const supportContentBlock = azimut.table('support_content_block', {
  id: uuid('id').primaryKey().defaultRandom(),
  org_id: uuid('org_id').notNull().references(() => organization.id, { onDelete: 'restrict' }),
  face_id: uuid('face_id').notNull().references(() => supportFace.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull(),
  // Hérité, facultatif depuis 0049 : A5.6 place le bloc par `block_index`.
  ordinal: integer('ordinal'),
  config: jsonb('config').notNull().default({}),
  // A5.6 : index de bloc, liaison (contenu résolu) et texte libre. Additifs —
  // cf. migration 0016. `ordinal`/`config` préexistants sont laissés en place.
  block_index: integer('block_index'),
  binding: jsonb('binding'),
  free_text: jsonb('free_text'),
}, (t) => [
  index('idx_content_block_org').on(t.org_id),
]);

// A5.6 : versions d'un support (brouillon → relu → approuvé → remplacé), avec
// l'empreinte du contenu et le chemin de l'artwork produit.
export const supportVersion = azimut.table('support_version', {
  id: uuid('id').primaryKey().defaultRandom(),
  org_id: uuid('org_id').notNull().references(() => organization.id, { onDelete: 'restrict' }),
  support_id: uuid('support_id').notNull().references(() => support.id, { onDelete: 'cascade' }),
  // 0100 — numéroté par la base ; la valeur par défaut n'est qu'une place.
  version: integer('version').notNull().default(0),
  state: text('state').notNull().default('draft'),
  artwork_path: text('artwork_path'),
  content_hash: text('content_hash'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  created_by: uuid('created_by'),
}, (t) => [
  index('idx_support_version_org').on(t.org_id),
  index('idx_support_version_support').on(t.support_id),
  unique('support_version_number_unique').on(t.support_id, t.version),
]);

/**
 * T-2.2 et 0099 — un gabarit de face (D8.2), unique par clé dans son
 * organisation. La base refuse une définition non conforme à D8.
 */
export const faceTemplate = azimut.table('face_template', {
  id: uuid('id').primaryKey().defaultRandom(),
  org_id: uuid('org_id').notNull().references(() => organization.id, { onDelete: 'restrict' }),
  key: text('key').notNull(),
  definition: jsonb('definition').notNull(),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('idx_face_template_org').on(t.org_id),
  unique().on(t.org_id, t.key),
]);

export const proof = azimut.table('proof', {
  id: uuid('id').primaryKey().defaultRandom(),
  org_id: uuid('org_id').notNull().references(() => organization.id, { onDelete: 'restrict' }),
  support_version_id: uuid('support_version_id').notNull().references(() => supportVersion.id, { onDelete: 'restrict' }),
  storage_path: text('storage_path').notNull(),
  issued_at: timestamp('issued_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('idx_proof_org').on(t.org_id),
  index('idx_proof_support_version').on(t.support_version_id),
]);

export const approval = azimut.table('approval', {
  id: uuid('id').primaryKey().defaultRandom(),
  org_id: uuid('org_id').notNull().references(() => organization.id, { onDelete: 'restrict' }),
  proof_id: uuid('proof_id').notNull().references(() => proof.id, { onDelete: 'restrict' }),
  decision: text('decision').notNull(),
  // 0101 — posé par la base : l'utilisateur de la session (`stamp_user_id`, 0076).
  user_id: uuid('user_id').notNull(),
  comment: text('comment').notNull().default(''),
  decided_at: timestamp('decided_at', { withTimezone: true }).notNull().defaultNow(),
  // 0101 — recopiée par la base depuis la version en revue.
  signature_hash: text('signature_hash').notNull(),
}, (t) => [
  index('idx_approval_org').on(t.org_id),
  index('idx_approval_proof').on(t.proof_id),
]);

export const installedSupport = azimut.table('installed_support', {
  id: uuid('id').primaryKey().defaultRandom(),
  org_id: uuid('org_id').notNull().references(() => organization.id, { onDelete: 'restrict' }),
  support_id: uuid('support_id').notNull().references(() => support.id, { onDelete: 'cascade' }),
  installed_at: timestamp('installed_at', { withTimezone: true }).notNull().defaultNow(),
  photo_path: text('photo_path'),
  installer_notes: text('installer_notes'),
  // 0047 : colonnes de A5.7, nullables — une pose antérieure n'a pas été relevée.
  installed_version: integer('installed_version'),
  condition: text('condition'),
  surveyed_by: uuid('surveyed_by'),
  surveyed_at: timestamp('surveyed_at', { withTimezone: true }),
}, (t) => [
  index('idx_installed_support_org').on(t.org_id),
]);

export const divergence = azimut.table('divergence', {
  id: uuid('id').primaryKey().defaultRandom(),
  org_id: uuid('org_id').notNull().references(() => organization.id, { onDelete: 'restrict' }),
  // 0041 : rattachée au support ou au nœud d'un point non couvert ; la pose
  // devient facultative, et `detail` remplace `notes`.
  installed_support_id: uuid('installed_support_id').references(() => installedSupport.id, { onDelete: 'cascade' }),
  support_id: uuid('support_id').references(() => support.id, { onDelete: 'cascade' }),
  node_id: uuid('node_id').references(() => node.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull(),
  detected_at: timestamp('detected_at', { withTimezone: true }).notNull().defaultNow(),
  resolved_at: timestamp('resolved_at', { withTimezone: true }),
  detail: jsonb('detail'),
}, (t) => [
  index('idx_divergence_org').on(t.org_id),
  index('idx_divergence_support').on(t.support_id),
  index('idx_divergence_node').on(t.node_id),
]);

export const workOrder = azimut.table('work_order', {
  id: uuid('id').primaryKey().defaultRandom(),
  org_id: uuid('org_id').notNull().references(() => organization.id, { onDelete: 'restrict' }),
  site_id: uuid('site_id').notNull().references(() => site.id, { onDelete: 'restrict' }),
  scope: jsonb('scope'),
  // 0048 : unité mineure entière avec sa devise (H8).
  estimated_cost_minor: bigint('estimated_cost_minor', { mode: 'number' }),
  currency: text('currency').notNull().default('EUR'),
  state: text('state').notNull().default('draft'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  closed_at: timestamp('closed_at', { withTimezone: true }),
}, (t) => [
  index('idx_work_order_org').on(t.org_id),
]);

/**
 * T-0.16 et 0103 — le registre des polices (G5.2). Fichier, métriques et
 * couverture sont posés par le service ; l'auteur de la déclaration, par la
 * base depuis la session.
 */
export const fontAsset = azimut.table('font_asset', {
  id: uuid('id').primaryKey().defaultRandom(),
  org_id: uuid('org_id').notNull().references(() => organization.id, { onDelete: 'restrict' }),
  family: text('family').notNull(),
  style: text('style').notNull(),
  weight: integer('weight').notNull(),
  storage_path: text('storage_path'),
  metrics_path: text('metrics_path'),
  metrics_hash: text('metrics_hash'),
  embeddable: boolean('embeddable').notNull().default(false),
  licence_kind: text('licence_kind').notNull().default('unknown'),
  licence_ref: text('licence_ref'),
  declared_by: uuid('declared_by'),
  declared_at: timestamp('declared_at', { withTimezone: true }),
  latin_coverage_ok: boolean('latin_coverage_ok').notNull().default(false),
}, (t) => [
  index('idx_font_asset_org').on(t.org_id),
  unique().on(t.org_id, t.family, t.style, t.weight),
]);
