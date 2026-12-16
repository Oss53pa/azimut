import { eq, inArray } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type { SiteData } from '@azimut/core-model';

import { organization } from './schema/org.js';
import {
  site, building, level, footprint, volume, planSource, planCalibration,
  zone, parkingSpace,
} from './schema/site.js';
import { siteRulesBinding } from './schema/charters.js';
import { node, edge, verticalLink, buildingLink, temporaryClosure } from './schema/graph.js';
import {
  category, pictogram, destination, destinationName,
  travelProfile,
} from './schema/directory.js';
import {
  support, supportTypology, supportTypologyFace, supportFace, supportContentBlock, supportVersion,
} from './schema/signage.js';
import { assembleSiteData } from './mapping/index.js';
import { setSessionIdentity } from './write-path.js';
import { loadSiteCharter } from './load-site-charter.js';

/** Ce que la lecture d'un site demande d'une base : sélectionner. */
type SiteReader<TSchema extends Record<string, unknown>> = Pick<PostgresJsDatabase<TSchema>, 'select'>;

/**
 * Lit un site sous l'identité déjà posée par l'appelant.
 *
 * Sous `FORCE ROW LEVEL SECURITY`, une lecture sans identité ne voit rien :
 * appelée hors d'une transaction identifiée, la fonction lève « organization
 * not found ». Le service de compilation passe par {@link loadSiteDataAs}.
 */
export async function loadSiteData<TSchema extends Record<string, unknown> = Record<string, never>>(
  db: SiteReader<TSchema>,
  orgId: string,
  siteId: string,
): Promise<SiteData> {
  const [orgRow] = await db
    .select()
    .from(organization)
    .where(eq(organization.id, orgId));
  if (!orgRow) throw new Error(`organization ${orgId} not found`);

  const [siteRow] = await db
    .select()
    .from(site)
    .where(eq(site.id, siteId));
  if (!siteRow) throw new Error(`site ${siteId} not found`);
  // A6.1 — le site doit appartenir à l'organisation demandée. Sans cette
  // vérification, un utilisateur membre de deux organisations ferait lire le
  // site de l'une sous le nom de l'autre.
  if (siteRow.org_id !== orgId) {
    throw new Error(`site ${siteId} not in organization ${orgId}`);
  }

  const buildingRows = await db
    .select()
    .from(building)
    .where(eq(building.site_id, siteId));

  // A5.8 — la table de rattachement fait foi pour les paquets du site.
  const bindingRows = await db
    .select()
    .from(siteRulesBinding)
    .where(eq(siteRulesBinding.site_id, siteId));
  const buildingIds = buildingRows.map((b) => b.id);

  const levelRows = buildingIds.length > 0
    ? await db.select().from(level).where(inArray(level.building_id, buildingIds))
    : [];
  const levelIds = levelRows.map((l) => l.id);

  const [
    footprintRows, planSourceRows, nodeRows, catRows, pictoRows, tpRows,
    supportRows, typologyRows,
  ] =
    await Promise.all([
      levelIds.length > 0
        ? db.select().from(footprint).where(inArray(footprint.level_id, levelIds))
        : Promise.resolve([]),
      levelIds.length > 0
        ? db.select().from(planSource).where(inArray(planSource.level_id, levelIds))
        : Promise.resolve([]),
      levelIds.length > 0
        ? db.select().from(node).where(inArray(node.level_id, levelIds))
        : Promise.resolve([]),
      db.select().from(category).where(eq(category.org_id, orgId)),
      db.select().from(pictogram).where(eq(pictogram.org_id, orgId)),
      db.select().from(travelProfile).where(eq(travelProfile.site_id, siteId)),
      db.select().from(support).where(eq(support.site_id, siteId)),
      db.select().from(supportTypology).where(eq(supportTypology.org_id, orgId)),
    ]);

  const footprintIds = footprintRows.map((f) => f.id);
  const nodeIds = nodeRows.map((n) => n.id);
  const planSourceIds = planSourceRows.map((p) => p.id);

  const [volumeRows, edgeRows, destRows, calibrationRows] = await Promise.all([
    footprintIds.length > 0
      ? db.select().from(volume).where(inArray(volume.footprint_id, footprintIds))
      : Promise.resolve([]),
    nodeIds.length > 0
      ? db.select().from(edge).where(inArray(edge.from_node_id, nodeIds))
      : Promise.resolve([]),
    footprintIds.length > 0
      ? db.select().from(destination).where(inArray(destination.footprint_id, footprintIds))
      : Promise.resolve([]),
    planSourceIds.length > 0
      ? db.select().from(planCalibration).where(inArray(planCalibration.plan_source_id, planSourceIds))
      : Promise.resolve([]),
  ]);

  const edgeIds = edgeRows.map((e) => e.id);
  const destIds = destRows.map((d) => d.id);
  const supportIds = supportRows.map((s) => s.id);

  const [vlinkRows, blinkRows, dnameRows, faceRows, versionRows] = await Promise.all([
    edgeIds.length > 0
      ? db.select().from(verticalLink).where(inArray(verticalLink.edge_id, edgeIds))
      : Promise.resolve([]),
    // M01.S10 : les liaisons inter-bâtiments se lisent par leurs arêtes, comme
    // les liaisons verticales. La table existait en base sans que rien ne la
    // charge, et la règle qui la rend obligatoire n'avait donc rien à lire.
    edgeIds.length > 0
      ? db.select().from(buildingLink).where(inArray(buildingLink.edge_id, edgeIds))
      : Promise.resolve([]),
    destIds.length > 0
      ? db.select().from(destinationName).where(inArray(destinationName.destination_id, destIds))
      : Promise.resolve([]),
    supportIds.length > 0
      ? db.select().from(supportFace).where(inArray(supportFace.support_id, supportIds))
      : Promise.resolve([]),
    supportIds.length > 0
      ? db.select().from(supportVersion).where(inArray(supportVersion.support_id, supportIds))
      : Promise.resolve([]),
  ]);

  // T-0.10 (0095) — les faces des typologies, sans quoi chaque typologie lue
  // en base serait refusée et ne produirait aucune ligne de message.
  const typologyIds = typologyRows.map((t) => t.id);
  const typologyFaceRows = typologyIds.length > 0
    ? await db.select().from(supportTypologyFace).where(inArray(supportTypologyFace.typology_id, typologyIds))
    : [];
  const faceIds = faceRows.map((f) => f.id);
  const blockRows = faceIds.length > 0
    ? await db.select().from(supportContentBlock).where(inArray(supportContentBlock.face_id, faceIds))
    : [];

  // A5.2 — les zones du socle. Elles pendent au niveau, comme les empreintes
  // qu'elles déclarent couvrir. Section S8 : un parking est une zone, et c'est
  // par ici que les contrôles du domaine `PARK` le voient désormais.
  const [zoneRows, parkingSpaceRows, closureRows] = await Promise.all([
    levelIds.length > 0
      ? db.select().from(zone).where(inArray(zone.level_id, levelIds))
      : Promise.resolve([]),
    // A5.3 — l'extension des empreintes de place, qui pend à l'empreinte.
    footprintIds.length > 0
      ? db.select().from(parkingSpace)
        .where(inArray(parkingSpace.footprint_id, footprintIds))
      : Promise.resolve([]),
    // O11 — les fermetures temporaires du site.
    db.select().from(temporaryClosure).where(eq(temporaryClosure.site_id, siteId)),
  ]);

  // T-0.16 — la charte du site, sa version tenue par la base et ses polices.
  const siteCharter = await loadSiteCharter(db, siteId);

  const assembled = assembleSiteData({
    organization: orgRow,
    site: siteRow,
    rules_bindings: bindingRows,
    buildings: buildingRows,
    levels: levelRows,
    plan_sources: planSourceRows,
    plan_calibrations: calibrationRows,
    footprints: footprintRows,
    volumes: volumeRows,
    nodes: nodeRows,
    edges: edgeRows,
    vertical_links: vlinkRows,
    building_links: blinkRows,
    categories: catRows,
    pictograms: pictoRows,
    destinations: destRows,
    destination_names: dnameRows,
    travel_profiles: tpRows,
    supports: supportRows,
    support_typologies: typologyRows,
    support_typology_faces: typologyFaceRows,
    support_faces: faceRows,
    content_blocks: blockRows,
    support_versions: versionRows,
    zones: zoneRows,
    parking_spaces: parkingSpaceRows,
    temporary_closures: closureRows,
  });
  return siteCharter === null ? assembled : { ...assembled, charter: siteCharter };
}

/**
 * A6.1 — lit un site sous l'identité d'un utilisateur, dans une transaction
 * qui la pose et la retire.
 *
 * C'est la lecture du service de compilation : un travail porte son demandeur
 * (migration 0070), et le service voit exactement ce que ce demandeur voit,
 * ni plus, ni moins. Le cloisonnement reste celui de la base.
 */
export async function loadSiteDataAs<TSchema extends Record<string, unknown> = Record<string, never>>(
  db: PostgresJsDatabase<TSchema>,
  userId: string,
  orgId: string,
  siteId: string,
): Promise<SiteData> {
  return db.transaction(async (tx) => {
    await setSessionIdentity(tx, { userId });
    return loadSiteData(tx, orgId, siteId);
  });
}
