/**

 * Typed IPC contract — the single source of truth for renderer <-> main calls.

 *

 * Capability-based: each namespace is a distinct capability the preload exposes.

 * Channels are namespaced; payloads are validated by Zod in the main handlers.

 *

 * This file re-exports all namespace contracts and combines them into the original

 * IpcContract, IPC_CHANNELS, and IpcChannel types for backward compatibility.

 */

import { ACHIEVEMENT_FACTS_CHANNELS, type AchievementFactsContract } from './achievementFacts.js';
import { AI_CHANNELS, type AiContract } from './ai.js';
import { AI_GENERATIONS_CHANNELS, type AiGenerationsContract } from './aiGenerations.js';
import { APPLICATIONS_CHANNELS, type ApplicationsContract } from './applications.js';
import { AUTOPILOT_CHANNELS, type AutopilotContract } from './autopilot.js';
import { BOARDS_CHANNELS, type BoardsContract } from './boards.js';
import { CLI_AGENTS_CHANNELS, type CliAgentsContract } from './cliAgents.js';
import { COMPANY_CONTACTS_CHANNELS, type CompanyContactsContract } from './companyContacts.js';
import { COMPANY_OVERVIEW_CHANNELS, type CompanyOverviewContract } from './companyOverview.js';
import { COMPANY_RESEARCH_CHANNELS, type CompanyResearchContract } from './companyResearch.js';
import { CONTACT_PROFILE_CHANNELS, type ContactProfileContract } from './contactProfile.js';
import { CREDENTIALS_CHANNELS, type CredentialsContract } from './credentials.js';
import { DATA_CHANNELS, type DataContract } from './data.js';
import { DEDUP_CHANNELS, type DedupContract } from './dedup.js';
import { DIALOG_CHANNELS, type DialogContract } from './dialog.js';
import { DISCOVERY_CHANNELS, type DiscoveryContract } from './discovery.js';
import { DOCUMENTS_CHANNELS, type DocumentsContract } from './documents.js';
import { PORTABLE_PREFS_CHANNELS, type PortablePrefsContract } from './portablePrefs.js';
export * from './export.js';
import { EMAIL_WATCH_CHANNELS, type EmailWatchContract } from './emailWatch.js';
import { EXPORT_CHANNELS, type ExportContract } from './export.js';
import { EXTENSION_BRIDGE_CHANNELS, type ExtensionBridgeContract } from './extensionBridge.js';
import { GEOCODE_CHANNELS, type GeocodeContract } from './geocode.js';
import { GITHUB_CHANNELS, type GitHubContract } from './github.js';
import { HELP_CHANNELS, type HelpContract } from './help.js';
import { INSIGHTS_CHANNELS, type InsightsContract } from './insights.js';
import { JOB_PREFERENCES_CHANNELS, type JobPreferencesContract } from './jobPreferences.js';
import { JOBS_CHANNELS, type JobsContract } from './jobs.js';
import { LINKEDIN_CHANNELS, type LinkedinContract } from './linkedin.js';
import { MATCH_CHANNELS, type MatchContract } from './match.js';
import type { MenuContract } from './menu.js';
import { NEARBY_COMPANIES_CHANNELS, type NearbyCompaniesContract } from './nearbyCompanies.js';
import { NOTIFICATIONS_CHANNELS, type NotificationsContract } from './notifications.js';
import { PRIVACY_CHANNELS, type PrivacyContract } from './privacy.js';
import { REFERRALS_CHANNELS, type ReferralsContract } from './referrals.js';
import { RESUME_CHANNELS, type ResumeContract } from './resume.js';
import { RESUME_PIPELINE_CHANNELS, type ResumePipelineContract } from './resumePipeline.js';
import { SCRAPE_CHANNELS, type ScrapeContract } from './scrape.js';
import { SUPPORT_CHANNELS, type SupportContract } from './support.js';
import { SYNC_CHANNELS, type SyncContract } from './sync.js';
import { SYSTEM_CHANNELS, type SystemContract } from './system.js';
import { UPDATER_CHANNELS, type UpdaterContract } from './updater.js';

// Combine all namespace contracts into the original IpcContract interface

export interface IpcContract {
  aiGenerations: AiGenerationsContract;
  applications: ApplicationsContract;
  system: SystemContract;
  jobs: JobsContract;
  ai: AiContract;
  documents: DocumentsContract;
  export: ExportContract;
  jobPreferences: JobPreferencesContract;
  contactProfile: ContactProfileContract;
  portablePrefs: PortablePrefsContract;
  github: GitHubContract;
  extensionBridge: ExtensionBridgeContract;
  emailWatch: EmailWatchContract;
  sync: SyncContract;
  scrape: ScrapeContract;
  match: MatchContract;
  geocode: GeocodeContract;
  credentials: CredentialsContract;
  linkedin: LinkedinContract;
  boards: BoardsContract;
  cliAgents: CliAgentsContract;
  privacy: PrivacyContract;
  achievementFacts: AchievementFactsContract;
  referrals: ReferralsContract;
  resume: ResumeContract;
  resumePipeline: ResumePipelineContract;
  support: SupportContract;
  help: HelpContract;
  insights: InsightsContract;
  autopilot: AutopilotContract;
  menu: MenuContract;
  notifications: NotificationsContract;
  updater: UpdaterContract;
  dialog: DialogContract;
  data: DataContract;
  dedup: DedupContract;
  discovery: DiscoveryContract;
  nearbyCompanies: NearbyCompaniesContract;
  companyContacts: CompanyContactsContract;
  companyResearch: CompanyResearchContract;
  companyOverview: CompanyOverviewContract;
}

// Combine all channel constants into the original IPC_CHANNELS object

export const IPC_CHANNELS = {
  aiGenerations: AI_GENERATIONS_CHANNELS,
  applications: APPLICATIONS_CHANNELS,
  system: SYSTEM_CHANNELS,
  jobs: JOBS_CHANNELS,
  ai: AI_CHANNELS,
  documents: DOCUMENTS_CHANNELS,
  export: EXPORT_CHANNELS,
  jobPreferences: JOB_PREFERENCES_CHANNELS,
  contactProfile: CONTACT_PROFILE_CHANNELS,
  portablePrefs: PORTABLE_PREFS_CHANNELS,
  github: GITHUB_CHANNELS,
  extensionBridge: EXTENSION_BRIDGE_CHANNELS,
  emailWatch: EMAIL_WATCH_CHANNELS,
  sync: SYNC_CHANNELS,
  scrape: SCRAPE_CHANNELS,
  match: MATCH_CHANNELS,
  geocode: GEOCODE_CHANNELS,
  credentials: CREDENTIALS_CHANNELS,
  linkedin: LINKEDIN_CHANNELS,
  boards: BOARDS_CHANNELS,
  cliAgents: CLI_AGENTS_CHANNELS,
  privacy: PRIVACY_CHANNELS,
  achievementFacts: ACHIEVEMENT_FACTS_CHANNELS,
  referrals: REFERRALS_CHANNELS,
  resume: RESUME_CHANNELS,
  resumePipeline: RESUME_PIPELINE_CHANNELS,
  support: SUPPORT_CHANNELS,
  help: HELP_CHANNELS,
  insights: INSIGHTS_CHANNELS,
  autopilot: AUTOPILOT_CHANNELS,
  notifications: NOTIFICATIONS_CHANNELS,
  updater: UPDATER_CHANNELS,
  dialog: DIALOG_CHANNELS,
  data: DATA_CHANNELS,
  dedup: DEDUP_CHANNELS,
  discovery: DISCOVERY_CHANNELS,
  nearbyCompanies: NEARBY_COMPANIES_CHANNELS,
  companyContacts: COMPANY_CONTACTS_CHANNELS,
  companyResearch: COMPANY_RESEARCH_CHANNELS,
  companyOverview: COMPANY_OVERVIEW_CHANNELS,
} as const;

// Union type of all channel strings

export type IpcChannel =
  (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS][keyof (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS]];

/**
 * Renderer-side protocol version. Must match the version returned by
 * `system.getProtocolVersion()` from the Tauri shell. A mismatch at startup
 * indicates a partially-updated install and should be surfaced to the user.
 */
export const PROTOCOL_VERSION = '1.1.0';

// Re-export individual namespace contracts for direct imports if needed

export * from './achievementFacts.js';
export {
  type ActiveAiConfig,
  AI_CHANNELS,
  type AiConfigSnapshot,
  type AiContract,
  type AiProviderRouting,
  type AiSearchSettings,
  type AiSpendModelThinking,
  type AiSpendProviderTotals,
  type AiSpendSummary,
  type AiSpendWindow,
  type AiStageOverride,
  type EmbeddingConfig,
  type EmbeddingSpaceInfo,
  type EmbeddingStatus,
  type ProviderModelInfo,
  type SalaryRange,
} from './ai.js';
export * from './aiGenerations.js';
export {
  type ApplicationChangedEvent,
  type ApplicationCreateResult,
  type ApplicationDetail,
  type ApplicationMutationResult,
  APPLICATIONS_CHANNELS,
  type ApplicationsContract,
  type ApplicationTrackRequest,
  type ApplicationUpdateRequest,
} from './applications.js';
export {
  AUTOPILOT_CHANNELS,
  type AutopilotBestMatch,
  type AutopilotBestMatchesResult,
  type AutopilotBestMatchSource,
  type AutopilotContract,
  type AutopilotFocusEvent,
  type AutopilotStepEvent,
} from './autopilot.js';
export {
  type BoardAuthRequirement,
  type BoardCatalogEntry,
  type BoardConnectResult,
  type BoardHealth,
  type BoardHealthEntry,
  type BoardHealthStatus,
  type BoardLoginErrorCode,
  BOARDS_CHANNELS,
  type BoardsContract,
  type BoardScrapeSummary,
  type BoardStatus,
  type CookieImportOutcome,
  type CookieImportResult,
} from './boards.js';
export * from './cliAgents.js';
export {
  CONTACT_PROFILE_CHANNELS,
  type ContactLink,
  type ContactProfile,
  type ContactProfileContract,
  type LocalizedText,
} from './contactProfile.js';
export { CREDENTIALS_CHANNELS, type CredentialsContract } from './credentials.js';
export { DATA_CHANNELS, type DataContract } from './data.js';
export { DEDUP_CHANNELS, type DedupContract } from './dedup.js';
export { DIALOG_CHANNELS, type DialogContract } from './dialog.js';
export { type DiscoveredCompany, DISCOVERY_CHANNELS, type DiscoveryContract } from './discovery.js';
export {
  type BaseExportRequest,
  type ConfidenceLevel,
  type ContactFieldConflict,
  DOCUMENTS_CHANNELS,
  type DocumentsContract,
  type ExportFontFamily,
  type ExportIssue,
  type ExportIssueSeverity,
  type ExportReport,
  LETTER_LAYOUT_LABELS,
  type LetterLayoutId,
  type ResumeField,
  type SectionSummary,
  type SourceSpan,
  type StructuredResume,
  TEMPLATE_LABELS,
  type TemplateId,
  type TemplateRecommendation,
  type TemplateRecommendSignals,
} from './documents.js';
export {
  EMAIL_WATCH_CHANNELS,
  type EmailWatchConnectRequest,
  type EmailWatchContract,
  type EmailWatchStatus,
} from './emailWatch.js';
export {
  EXTENSION_BRIDGE_CHANNELS,
  type ExtensionAiAssistSetting,
  type ExtensionAutofillSetting,
  type ExtensionAutoTrackSetting,
  type ExtensionBridgeChangedEvent,
  type ExtensionBridgeContract,
  type ExtensionBridgeStatus,
  type ExtensionBridgeTokenResult,
} from './extensionBridge.js';
export { GEOCODE_CHANNELS, type GeocodeContract, type GeocodeSuggestion } from './geocode.js';
export { GITHUB_CHANNELS, type GitHubContract, type GitHubRepo } from './github.js';
export { HELP_CHANNELS, type HelpContract } from './help.js';
export * from './insights.js';
export { JOB_PREFERENCES_CHANNELS, type JobPreferencesContract } from './jobPreferences.js';
export { JOBS_CHANNELS, type JobsContract } from './jobs.js';
export { LINKEDIN_CHANNELS, type LinkedinContract } from './linkedin.js';
export { MATCH_CHANNELS, type MatchContract } from './match.js';
export {
  type MenuActionEvent,
  type MenuContract,
  type MenuNavigateEvent,
  type PendingMenuIntent,
} from './menu.js';
export { NOTIFICATIONS_CHANNELS, type NotificationsContract } from './notifications.js';
export * from './portablePrefs.js';
export {
  type CrashReportingSettings,
  PRIVACY_CHANNELS,
  type PrivacyContract,
  type PrivacyResetResult,
} from './privacy.js';
export * from './referrals.js';
export {
  type ContentReportPayload,
  type MissingMetric,
  RESUME_CHANNELS,
  type ResumeContract,
} from './resume.js';
export {
  type PipelineFabrication,
  type PipelineQualityReport,
  type PipelineQualityReportSlot,
  type PipelineRunDetail,
  type PipelineRunEvent,
  type PipelineRunMetrics,
  type PipelineRunStarted,
  type PipelineRunStatus,
  type PipelineRunSummary,
  RESUME_PIPELINE_CHANNELS,
  type ResumePipelineContract,
} from './resumePipeline.js';
export {
  type HybridSearchArms,
  type HybridSearchArmStatus,
  type HybridSearchOutcome,
  type HybridSearchResult,
  type ResolvedPostingIdentity,
  SCRAPE_CHANNELS,
  type ScrapeContract,
  type UpdateDescriptionResult,
} from './scrape.js';
export { SUPPORT_CHANNELS, type SupportContract } from './support.js';
export {
  SYNC_CHANNELS,
  type SyncConfigureRequest,
  type SyncContract,
  type SyncRunReport,
  type SyncStatus,
} from './sync.js';
export { SYSTEM_CHANNELS, type SystemContract } from './system.js';
export {
  type ChangelogRelease,
  type ChangelogResult,
  type UpdateCheckResult,
  UPDATER_CHANNELS,
  type UpdaterContract,
} from './updater.js';
