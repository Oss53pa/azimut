/**
 * Le dépôt de sites — le port entre les écrans et la donnée.
 *
 * Les écrans consomment `SiteData` et rien d'autre ; d'où il vient ne les
 * regarde pas. Deux adaptateurs l'implémentent : les sites de référence du
 * dépôt, en mémoire, et le dépôt réel lu par l'API REST.
 *
 * Toute défaillance remonte en `RepositoryError`, avec un code du catalogue
 * D2 : l'interface ne montre jamais un message de plateforme brut.
 */
import type { AdvertisingData } from './advertising-data.js';
import type {
  BudgetRegistry, CharterRegistry, InspectionRegistry, MaintenanceRegistry, TenantRegistry, SiteData,
  SiteRulesBinding, SiteVocabulary, WayfindingRegistry, WorksiteRegistry,
} from '@azimut/core-model';

export type SiteSummary = {
  readonly id: string;
  readonly org_id: string;
  readonly name: string;
  readonly country_code: string;
  /** A5.8 — les paquets rattachés, socle et surcouche, depuis la table qui fait foi. */
  readonly rules_bindings: readonly SiteRulesBinding[];
};

/**
 * Q9 — un pays du référentiel global, tel que M1 (partie M) le propose.
 *
 * Les deux noms voyagent ensemble : l'écran affiche celui de la langue active,
 * et le référentiel ne se relit pas à chaque bascule de langue.
 */
export type CountrySummary = {
  readonly code: string;
  readonly name_fr: string;
  readonly name_en: string;
  /** Les fuseaux du pays. M1 (partie M) pré-remplit quand il n'y en a qu'un. */
  readonly timezones: readonly string[];
  /** Q4 — devise proposée par défaut à une entité juridique du pays, ou nulle. */
  readonly default_currency_code: string | null;
};

/**
 * Q5 — une entité juridique de l'organisation.
 *
 * M1 (partie M) n'affiche son champ que si l'organisation en porte au moins
 * une : « à défaut, le formulaire indique où la créer, jamais un sélecteur
 * vide ».
 */
export type LegalEntitySummary = {
  readonly id: string;
  readonly legal_name: string;
};

/** J3 — les lignes d'esquisse d'un site, colonnes de la base. */
export type SketchRows = {
  readonly layers: readonly (Readonly<Record<string, unknown>> & { readonly id: string })[];
  readonly strokes: readonly (Readonly<Record<string, unknown>> & { readonly id: string })[];
};

type StoredValues = Readonly<Record<string, unknown>> & { readonly id: string };

/**
 * R12 — le circuit du tableau des messages, colonnes de la base : les
 * versions du tableau, leurs lignes, les décisions prises sur elles, les
 * passages de la validation de complétude que l'émission pour revue lit
 * (M02.W11), et les annotations de révision avec leur fil (J4), qui bloquent
 * l'approbation. Ni le compilateur ni les moteurs ne les lisent par ici.
 */
export type ScheduleRecords = {
  readonly schedules: readonly StoredValues[];
  readonly lines: readonly StoredValues[];
  readonly approvals: readonly StoredValues[];
  readonly validations: readonly StoredValues[];
  readonly annotations: readonly StoredValues[];
  readonly annotationReplies: readonly StoredValues[];
};

export const NO_SCHEDULE_RECORDS: ScheduleRecords = {
  schedules: [], lines: [], approvals: [], validations: [], annotations: [], annotationReplies: [],
};

export const REPOSITORY_KINDS = ['reference', 'postgrest'] as const;
export type RepositoryKind = (typeof REPOSITORY_KINDS)[number];

export type SiteRepository = {
  readonly kind: RepositoryKind;
  /** Origine de la donnée, citée telle quelle dans l'interface. */
  readonly origin: string;
  listSites(): Promise<readonly SiteSummary[]>;
  loadSite(siteId: string): Promise<SiteData>;
  /**
   * Ce que le site oppose à ses textes : lexique de charte, faits,
   * affirmations de source.
   *
   * Séparé de `loadSite` parce que ce n'est pas de la géométrie et qu'un site
   * se dessine sans : une carte s'affiche, un contrôle de vocabulaire attend.
   * Un dépôt qui n'en porte pas rend un vocabulaire vide, et les contrôles se
   * rangent alors parmi les non exercés — jamais parmi les réussis.
   */
  loadVocabulary(siteId: string): Promise<SiteVocabulary>;
  /**
   * N2.2 — le registre du wayfinding : zones d'orientation, règles de
   * nommage, niveaux d'information par typologie. Lu à part comme le
   * vocabulaire : un site se dessine sans lui, et un dépôt qui n'en porte pas
   * rend un registre vide.
   */
  loadWayfindingRegistry(siteId: string): Promise<WayfindingRegistry>;
  /**
   * A5.8 — les chartes du site, avec leurs couleurs, caractères, règles et
   * lexique. Lues à part, par l'écran qui les montre ; un dépôt qui n'en
   * porte pas rend un registre vide.
   */
  loadCharterRegistry(siteId: string): Promise<CharterRegistry>;
  /**
   * A5.7 — le parc posé : supports posés, divergences enregistrées, ordres de
   * travaux, lus tels que la base les porte. À part, pour les écrans du
   * module 08 ; un dépôt qui n'en porte pas rend un registre vide.
   */
  loadMaintenanceRegistry(siteId: string): Promise<MaintenanceRegistry>;
  /**
   * H6 — le chantier : lots, créneaux et réserves de pose (0042). Le dépôt de
   * référence sert un jeu de démonstration, que les écrans signalent.
   */
  loadWorksiteRegistry(siteId: string): Promise<WorksiteRegistry>;
  /**
   * H8 — le budget : coûts de référence de l'organisation, lignes du site
   * (0043). Le dépôt de référence sert un jeu de démonstration.
   */
  loadBudgetRegistry(siteId: string): Promise<BudgetRegistry>;
  /**
   * I5.6 — les tournées d'inspection et leurs constats (0044). Le dépôt de
   * référence sert un jeu de démonstration.
   */
  loadInspectionRegistry(siteId: string): Promise<InspectionRegistry>;
  /**
   * H4 — la régie : emplacements, réservations, options et visuels (0045),
   * avec la file de réception et la fiche technique, que la base ne porte
   * pas encore. Le dépôt de référence sert un jeu de démonstration.
   */
  loadAdvertisingData(siteId: string): Promise<AdvertisingData>;
  /**
   * H5 — les enseignes locataires : versions du règlement, dossiers et
   * pièces (0046). Le dépôt de référence sert un jeu de démonstration.
   */
  loadTenantRegistry(siteId: string): Promise<TenantRegistry>;
  /**
   * J3 — la couche d'esquisse du site, telle que la base la porte. À part du
   * site : une esquisse n'entre dans aucun calcul ni aucun livrable (J3.3).
   * Un dépôt qui n'en porte pas rend une couche vide.
   */
  loadSketch(siteId: string): Promise<SketchRows>;
  /**
   * R12 — le circuit du tableau des messages, tel que la base le porte. Un
   * dépôt qui n'en porte pas rend des listes vides.
   */
  loadScheduleRecords(siteId: string): Promise<ScheduleRecords>;
  /**
   * Q9 — les pays du référentiel global, triés par code.
   *
   * Lecture de la table `country`, et non d'une liste écrite dans l'écran :
   * « Aucune liste de pays ni correspondance vers les fuseaux dans le code. »
   */
  listCountries(): Promise<readonly CountrySummary[]>;
  /** Q5 — les entités juridiques de l'organisation, triées par nom. */
  listLegalEntities(): Promise<readonly LegalEntitySummary[]>;
};

/**
 * Une défaillance d'accès à la donnée n'est pas une anomalie.
 *
 * D2.2 : « Toute anomalie produite par un moteur figure dans ce catalogue. »
 * Un moteur n'a ni réseau ni base (A4.1). Une requête qui échoue n'est donc
 * pas du ressort du catalogue, et le domaine `NET` qui y figurait n'était
 * autorisé par aucun des quatorze documents.
 *
 * Ce que les documents en disent, eux, c'est que ces situations sont des
 * **états d'écran** : F7 (partie F) en fait deux des six obligatoires, « Hors
 * ligne » et
 * « Droit refusé », et M1 (partie M) comme M2 les reprennent écran par écran.
 * Une
 * défaillance porte donc ici le nom de son genre, et l'état qu'elle appelle.
 * Jamais la forme `DOMAINE.CODE`, pour qu'elle ne puisse pas être confondue
 * avec une anomalie ni traduite comme telle.
 */
export const REPOSITORY_FAILURES = [
  'request_failed',
  'unauthorized',
  'forbidden',
  'not_found',
  'offline',
  // Une ligne enregistrée que le lecteur ne sait pas relire (0088, 0090).
  // Le dépôt a répondu : ni la connexion ni le droit ne sont en cause.
  'unreadable',
  // Lot 8 de l'audit : le dépôt a refusé pour dépassement de débit (429).
  'rate_limited',
] as const;
export type RepositoryFailure = (typeof REPOSITORY_FAILURES)[number];

/**
 * Les six états de F7 qu'un écran traite, par leur seul nom.
 *
 * Le type homonyme de  porte, lui, la charge de
 * chaque état — le message d'erreur, ce qui manque, ce qui reste possible. Ici
 * on n'a que le genre, parce qu'une défaillance de dépôt ne sait pas encore ce
 * que l'écran dira.
 */
export type ScreenStateKind =
  | 'empty' | 'loading' | 'partial' | 'error' | 'offline' | 'permission_denied';

/**
 * L'état d'écran qu'appelle chaque défaillance (F7).
 *
 * `unauthorized` mène à « Droit refusé » comme `forbidden` : du point de vue
 * de l'écran, une session expirée et un droit manquant demandent la même
 * chose — dire ce qui n'est pas permis et à qui s'adresser.
 */
export const FAILURE_SCREEN_STATE: Readonly<Record<RepositoryFailure, ScreenStateKind>> = {
  'request_failed': 'error',
  unauthorized: 'permission_denied',
  forbidden: 'permission_denied',
  'not_found': 'error',
  offline: 'offline',
  unreadable: 'error',
  'rate_limited': 'error',
};

/** Une défaillance d'accès à la donnée. */
export class RepositoryError extends Error {
  readonly failure: RepositoryFailure;
  /** Détail technique, affiché en second plan : statut, URL, message. */
  readonly detail: string;

  constructor(failure: RepositoryFailure, detail: string) {
    super(`${failure}: ${detail}`);
    this.name = 'RepositoryError';
    this.failure = failure;
    this.detail = detail;
  }

  /** L'état d'écran que cette défaillance appelle (F7). */
  get screenState(): ScreenStateKind {
    return FAILURE_SCREEN_STATE[this.failure];
  }
}

/** Traduit un statut HTTP en genre de défaillance. */
export function failureForStatus(status: number): RepositoryFailure {
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status === 429) return 'rate_limited';
  return 'request_failed';
}

export function isRepositoryError(value: unknown): value is RepositoryError {
  return value instanceof RepositoryError;
}
