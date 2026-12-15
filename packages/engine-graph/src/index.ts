export { validateGraph } from './validate-graph.js';
export type { ValidationResult } from './validate-graph.js';
export type { GraphScope } from './graph-scope.js';
export { buildAdjacency, buildDirectedAdjacency, bfs } from './graph-traversal.js';
export { computeRoute } from './compute-route.js';
export type { RouteOptions } from './compute-route.js';
export type { Route, RouteSite } from './compute-route.js';
export { RouteCache } from './route-cache.js';
export { deriveDecisionPoints } from './decision-points.js';
export type { DecisionPoint } from './decision-points.js';
export {
  auditCoverage,
  auditAccessibility,
  auditEvacuation,
} from './audit.js';
export type {
  Support,
  CoverageReport,
  AccessibilityReport,
  EvacuationReport,
} from './audit.js';
export { auditLexicon } from './audit-lexicon.js';
export type { LexiconReport } from './audit-lexicon.js';
export { auditSiteFacts } from './audit-site-facts.js';
export type { SiteFactReport } from './audit-site-facts.js';
export { checkableTexts } from './site-texts.js';
export type { CheckableText } from './site-texts.js';
export { auditSourceClaims } from './audit-source-claims.js';
export type { SourceDiscrepancyReport } from './audit-source-claims.js';
export { auditParking } from './audit-parking.js';
export { auditParkingZones } from './audit-parking-zones.js';
export type { ParkingZoneReport } from './audit-parking-zones.js';
export type { ParkingReport, ParkingInput } from './audit-parking.js';
export { auditBoundText } from './audit-bound-text.js';
export type { DocumentTextReport } from './audit-bound-text.js';
export { buildDocumentBindings } from './document-bindings.js';
export type { DocumentBindings } from './document-bindings.js';
export { reconcile } from './reconciliation.js';
export { reconciliationToCsv, csvCell } from './reconciliation-export.js';
export type { ReconciliationLang } from './reconciliation-export.js';
export type {
  SurveyedSupport,
  ExpectedSupport,
  ReconciliationLine,
  ReconciliationReport,
} from './reconciliation.js';
export { validateDirectory } from './validate-directory.js';
export type { DirectoryValidationResult } from './validate-directory.js';
export { validateGeometry } from './validate-geometry.js';
export type { GeometryValidationResult } from './validate-geometry.js';
export {
  validateLibrary,
  guardSafetyRegistry,
  guardSafetyDeletion,
  guardSafetyCreation,
} from './validate-library.js';
export { importSupports } from './import-supports.js';
export { qualifyCad } from './qualify-cad.js';
export type {
  CadEntity,
  CadLayer,
  CadEntitySet,
  CadUnit,
  CadQualificationOptions,
  CadQualificationReport,
} from './qualify-cad.js';
export { validateSupports } from './validate-supports.js';
export type { SupportValidationResult } from './validate-supports.js';
export { resolveFaceContent } from './resolve-face.js';
export { guardCharterOnSafety } from './guard-safety.js';
export type { CharterApplication } from './guard-safety.js';
export type {
  ResolvedBlock,
  ResolvedContent,
  ResolvedDestinationEntry,
  ResolvedFace,
} from './resolve-face.js';
export type {
  ImportedSupport,
  ImportLineResult,
  ImportReport,
  ImportSupportsOptions,
  SupportCondition,
  DimensionsSource,
} from './import-supports.js';
export type {
  LibraryValidationResult,
  PictogramMutation,
  PictogramCreation,
} from './validate-library.js';
export { computeQuantities, quantityReportToCsv } from './compute-quantities.js';
export { auditTypography } from './audit-typography.js';
export {
  auditSentenceLength, splitSentences, countWords,
} from './audit-sentence-length.js';
export type { SentenceLengthReport } from './audit-sentence-length.js';
export type { TypographyReport } from './audit-typography.js';
export { runChecks } from './run-checks.js';
export type {
  CheckReport, SiteVocabulary, CheckMode, CheckOptions,
} from './run-checks.js';
export {
  renderFace, renderFaceWithMeasures, destinationListFontSizeMm,
  destinationListBlockHeightMm, faceUsesAccent,
  headerFontSizeMm, checkFaceContentFit,
} from './render-face.js';
export type { FaceRender, TextMeasure } from './render-face.js';
export { checkFaceContrast } from './face-quality.js';
export type { FaceContrastInput } from './face-quality.js';
export { checkCharHeight, requiredCharHeightMm } from '@azimut/rules';
export type { CharHeightInput } from '@azimut/rules';
export type { LoadedRulesPack, RulesPackIndex, RulesPackSource } from '@azimut/rules';
// buildRulesPackIndex lit le disque : il reste sur @azimut/rules/loader,
// sinon le studio l'embarquerait et son build casserait.
export { resolveSiteRulesPack, boundRulesPackIdentities } from '@azimut/rules';
// I5.4 / N5.2-R7 — le paquet de règles publicitaires. Même raison que ci-dessus :
// le studio l'atteint par ici, sans dépendre du chargeur qui lit le disque.
export { guardAdRulesPack } from '@azimut/rules';
export type { AdRulesPack } from '@azimut/rules';
export { compileTemplate } from './compile-template.js';
export { deriveFaceTemplates, faceTemplateOverrides, type FaceTemplateOverride } from './derive-face-templates.js';
export { computeFaceFormat } from './face-format.js';
export type { FaceFormat, FaceFormatInput } from './face-format.js';
export type { FaceDimensions } from './compile-template.js';
export type { FaceTheme, RenderFaceOptions } from './render-face.js';
export { validateProofs } from './validate-proofs.js';
export type { ProofValidationResult } from './validate-proofs.js';
export { computeGraphHash, computeInputsHash } from './compute-hashes.js';
export { computeStaleFaces, resolvedFaceContentHash } from './compute-staleness.js';
export { resolvedFaceHash } from './resolved-face-hash.js';
export type { ResolvedFaceHashSources } from './resolved-face-hash.js';
export type {
  FaceHashDescriptor,
  FaceStaleness,
  StalenessReport,
} from './compute-staleness.js';
export type {
  CsvLang,
  PlacedSupport,
  TypeQuantity,
  BuildingQuantity,
  LevelQuantity,
  QuantityReport,
} from './compute-quantities.js';
export { importOccupancy } from './import-occupancy.js';
export { parseCsvRecords, readCsv } from './csv-utils.js';
export type { CsvLimits, CsvRecord, CsvRead } from './csv-utils.js';
export type {
  ImportedOccupancy,
  OccupancyLineResult,
  OccupancyImportReport,
} from './import-occupancy.js';

// H2.5 — Tableau des messages
export {
  INFORMATION_LEVELS,
  NO_WAYFINDING_RULES,
  SCHEDULE_STATES,
  computeScheduleInputsHash,
  isInformationLevel,
  isScheduleState,
  lineFingerprint,
  messageLineId,
  reduceInformationLevel,
} from './message-schedule.js';
export type {
  InformationLevel,
  MessageEntry,
  MessageLine,
  MessageSchedule,
  ScheduleInputs,
  ScheduleState,
  TypologyInformationLevels,
  WayfindingRules,
} from './message-schedule.js';
export { generateMessageSchedule } from './message-schedule-generate.js';
export type { GenerateScheduleOptions } from './message-schedule-generate.js';
export { checkMessageSchedule, refreshStaleFlags } from './message-schedule-checks.js';
export type { StaleDiff } from './message-schedule-checks.js';
export { messageScheduleToCsv, messageScheduleToMarkdown } from './message-schedule-export.js';
export type { ScheduleLang } from './message-schedule-export.js';
// R12 (partie R) — circuit de validation du tableau des messages
export { diffSchedules, visibleDiffLines, LINE_CHANGES } from './message-schedule-diff.js';
export type {
  DiffCounts, FieldChange, LineChange, LineDiff, ScheduleDiff,
} from './message-schedule-diff.js';
export {
  SCHEDULE_TRANSITIONS,
  SCHEDULE_TRIGGERS,
  transitionSchedule,
  triggersFrom,
} from './message-schedule-state.js';
export type {
  ScheduleTransition,
  ScheduleTransitionContext,
  ScheduleTransitionRule,
  ScheduleTrigger,
} from './message-schedule-state.js';
export {
  composeFace,
  faceIndexForSide,
  resolveFaceFromSchedule,
} from './compose-face.js';
export type {
  ComposeFaceOptions,
  ResolveFromScheduleOptions,
} from './compose-face.js';
export {
  guardExposureHypotheses, guardFlowResultExport,
  entryWeightSum, ENTRY_WEIGHT_TOTAL,
} from './exposure.js';
export type {
  ExposureHypotheses,
  EntryWeight,
  AttractionWeight,
  VisibilityCone,
} from './exposure.js';
export {
  assessCorrelation, guardMonetaryEstimate,
  isDeclaredThreshold, isSourcedObservation, MIN_CORRELATION_PAIRS,
} from './correlation.js';
export type {
  CorrelationAssessment,
  CorrelationMethod,
  CorrelationStatus,
  ExposureIndex,
  MonetaryEstimateHypothesis,
  PerformanceObservation,
  PerformanceSourceKind,
} from './correlation.js';
export { guardPictogramsVector } from './detect-raster.js';
export type { PictogramSvg } from './detect-raster.js';
export {
  guardReviewClosure,
  REVIEW_ANNOTATION_STATES,
} from './guard-review-closure.js';
export type {
  ReviewAnnotation,
  ReviewAnnotationState,
  ReviewAnchor,
} from './guard-review-closure.js';
export {
  auditPictogramComprehension,
  COMPREHENSION_STATES,
} from './audit-pictograms.js';
export type {
  PictogramComprehension,
  ComprehensionState,
} from './audit-pictograms.js';
export { guardLibraryImport } from './guard-library-import.js';
export type { LibrarySymbol } from './guard-library-import.js';
export { guardFamilyConsistency } from './guard-family-consistency.js';
export type {
  FamilyMember,
  PictogramFamily,
  FamilyStyle,
} from './guard-family-consistency.js';
export { guardNamingCollisions } from './guard-naming.js';
export type { NamedEntity } from './guard-naming.js';
export { guardWayfindingContinuity } from './guard-continuity.js';
export type {
  JalonnementSequence,
  JalonnementStep,
} from './guard-continuity.js';
export { routeSteps } from './route-steps.js';
export type { RouteStep, RouteSteps, StepInstruction } from './route-steps.js';
export { renderRouteAnimation } from './route-animation.js';
export type {
  RouteForAnimation,
  RouteScene,
  RouteAnimationTheme,
  RouteAnimationOptions,
  RouteMarkerRole,
  RouteLevelFrame,
  RouteLevelChange,
  RouteOrientation,
  RouteAnimation,
} from './route-animation.js';
