export { buildFilename, exportDOCX, exportPDF, exportTXT, renderDocumentPreview } from './export';
export {
  BODY_PT_PRESETS,
  bodyPresetOf,
  type BodyPtPreset,
  clampBodyPt,
} from './export/document-overrides';
export {
  type Fabrication,
  type FabricationPresentation,
  isFabricationResolved,
  parseFabrications,
  presentFabrication,
  removeEvidenceLines,
  unresolvedCount,
} from './fabrications';
export {
  extractMetadata,
  generateApplicationAnswer,
  generateApplicationEmail,
  generateCoverLetter,
  type GeneratedGitHubProject,
  generateGitHubProjects,
  generateHelpAnswer,
  generateInterviewQuestions,
  generateJobAdSummary,
  generateLikelyInterviewQuestions,
  generateLinkedInProfile,
  generateOutreach,
  generateOutreachImprove,
  generateReferral,
  generateReferralImprove,
  generateResume,
  generateStarFeedback,
  type GenerationMeta,
  type GenerationMode,
  type LikelyQuestion,
  lookupSalaryRange,
  MODES,
  parseInterviewQuestions,
  parseLikelyQuestions,
  parseStarFeedback,
  researchAnswer,
  researchCompany,
  resolveRewriteTimeoutMs,
  rewriteSelection,
  type StarCompleteness,
  type StarFeedback,
  synthesizeResume,
} from './generation';
export { buildLinkSuggestions } from './links';
export {
  OUTPUT_LANGUAGES,
  type OutputLanguage,
  safeLocale,
  type SupportedLocale,
  VALID_LOCALES,
} from './locales';
export {
  applyOutputLanguage,
  explicitOutputLanguage,
  OUTPUT_LANGUAGE_AUTO,
} from './outputLanguage';
export {
  computeQualityReport,
  hashText,
  mergeRecheckedReport,
  parseQualityReport,
  type QualityReport,
  type QualityReportSlot,
  serializeQualityReport,
} from './quality-report';
export {
  buildSectionVerdicts,
  sectionKeyForHeading,
  type SectionVerdict,
} from './section-verdicts';
export {
  type AtsModeHintKey,
  atsModeHintKey,
  isDecoratedLetterLayout,
  isDesignTier,
  isPhotoTemplate,
  isTwoColumnTemplate,
  LETTER_LAYOUT_IDS,
  type LetterLayoutId,
  shouldClearAtsMode,
  TEMPLATE_IDS,
  type TemplateId,
  TEMPLATES,
} from './templates';
export type {
  InterviewAnswers,
  InterviewEducation,
  InterviewEntry,
  InterviewExperience,
  InterviewProject,
  InterviewPublication,
} from '@ajh/prompts/builder';

/**
 * Debounce window (ms) for persisting an in-progress inline edit to a saved
 * generation. Shared so the two edit surfaces (GenerationCard, the tailor
 * flow's useTailorPipeline) stay in lockstep.
 */
export const PERSIST_DEBOUNCE_MS = 800;
export type {
  EmphasisId,
  InterviewAudience,
  RewriteDocType,
  SalaryRange,
} from '@ajh/prompts/generate';
export {
  CONNECTION_NOTE_LIMIT,
  countryFromLocation,
  EMPHASIS_OPTIONS,
  INTERVIEW_AUDIENCES,
  INTERVIEW_QUESTIONS_PER_AUDIENCE,
  LETTER_MARKET_IDS,
  letterConventions,
  resolveMarket,
} from '@ajh/prompts/generate';
