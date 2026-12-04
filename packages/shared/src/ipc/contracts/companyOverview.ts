import type { ResearchWarning } from './companyResearch.js';

/** One application of the company. */
export interface OverviewApplication {
  id: string;
  title: string;
  /** The application status id (`saved`, `applied`, `screening`, ...). */
  status: string;
  /** Epoch ms: when it was applied, else when it was created. */
  date: number;
  /** Empty for a manual application without a link. */
  jobUrl: string;
}

/** One job posting of the company that is in the Jobs list now. */
export interface OverviewPosting {
  id: string;
  url: string;
  title: string;
  location?: string;
  /** Epoch ms, when the board gave one. */
  postedAt?: number;
  /** The board it came from. */
  board: string;
}

/** One outreach row (referral, recruiter or hiring-manager contact). */
export interface OverviewOutreach {
  id: string;
  name: string;
  role: string;
  /** `draft` | `sent` | `replied`. */
  status: string;
  /** Empty for a row without a posting. */
  jobUrl: string;
  /** `referral` | `recruiter` | `hiring_manager` | `follow_up` | `thank_you` | `cold_intro`. */
  purpose: string;
  /** Cold-intro recipient address; empty when unset (older rows, non-email outreach). */
  recipientEmail: string;
}

/** A job board the company is known on; `starred` means Autopilot tracks it. */
export interface OverviewWatched {
  atsKind: string;
  slug: string;
  starred: boolean;
}

/** Everything the app knows about one company, joined by name when asked. */
export interface CompanyOverview {
  /** The normalized name records are matched on. */
  key: string;
  /** The most common spelling among the matching records. */
  displayName: string;
  /** The saved company (`companyContacts`) for this company, if there is one. */
  savedCompanyId?: number;
  /** Its saved website, if it has one. */
  website?: string;
  applications: OverviewApplication[];
  postings: OverviewPosting[];
  outreach: OverviewOutreach[];
  watched: OverviewWatched[];
}

/** Where a suggested website came from: an apply link of the company, or Wikidata. */
export type WebsiteSuggestionSource = 'applyUrl' | 'wikidata';

export interface WebsiteSuggestion {
  /** An `http(s)` address, a bare domain without a path. */
  url: string;
  source: WebsiteSuggestionSource;
}

/** Result of {@link CompanyOverviewContract.suggestWebsite}. */
export interface WebsiteSuggestions {
  /** At most three, one per registrable domain. */
  suggestions: WebsiteSuggestion[];
  /** Non-fatal problems of the Wikidata request, same codes as company research. */
  warnings: ResearchWarning[];
}

/**
 * Company-overview namespace: the read-time join of everything the app holds
 * about one company by name (applications, Jobs postings, outreach, watched
 * boards, the saved company), and website suggestions for a company that has no
 * website yet. Company facts only; nothing is stored here.
 */
export interface CompanyOverviewContract {
  /**
   * The overview of the company called `name` (`company_overview` in
   * `apps/desktop/src-tauri/src/commands/company_overview.rs`). Records of other
   * stores match when their company name normalizes to the same key as `name`,
   * or to the name of a saved company on the same website domain. Each list is
   * capped at 50 rows. Rejects an empty or over-long name.
   */
  get(name: string): Promise<CompanyOverview>;

  /**
   * Candidate websites for `name` (`company_website_suggest`): the registrable
   * domain of its own apply links unless that is a job board, and the official
   * website of the one Wikidata item labelled exactly `name`. Empty, with no
   * request, when the company already has a saved website. Best-effort: a
   * failed request gives fewer suggestions plus a warning, never an error. The
   * user confirms a suggestion before anything is saved.
   */
  suggestWebsite(name: string): Promise<WebsiteSuggestions>;
}

export const COMPANY_OVERVIEW_CHANNELS = {
  get: 'company_overview:get',
  suggestWebsite: 'company_overview:suggestWebsite',
} as const;
