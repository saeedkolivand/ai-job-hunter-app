/** A concrete email opener grounded in one fetched page of the company's own site. */
export interface ResearchHook {
  text: string;
  /** The page the opener came from. */
  sourceUrl: string;
}

/** What the company says about itself, condensed by one AI call over its own pages. */
export interface ResearchBrief {
  /** What the company does, 2-3 sentences. */
  summary: string;
  products: string[];
  customers: string[];
  techStack: string[];
  values: string[];
  locations: string[];
  /** 2-3 openers for a cold email, each with the page it came from. */
  hooks: ResearchHook[];
}

/** The brief and open roles compared with the user's résumé. Claims rest on the résumé only. */
export interface ResearchFit {
  /** Where the résumé matches what the company does or hires for. */
  overlaps: string[];
  /** What the company or its roles emphasise that the résumé does not show. */
  gaps: string[];
  /** One sentence on how the candidate could position themselves. */
  angle: string;
  /** The document the comparison used. */
  resumeId: string;
}

/** One open position on the company's job board. */
export interface ResearchRole {
  title: string;
  /** Empty when the board gave none. */
  location: string;
  url: string;
}

/** Open roles of a job board linked from the company's own site. */
export interface ResearchOpenRoles {
  /** Board registry id (e.g. `greenhouse`); with `slug` it is what "Watch" stars. */
  ats: string;
  slug: string;
  /** The link on the company's site that revealed the board. */
  boardUrl: string;
  /** How many roles the board listed; `roles` is capped. */
  total: number;
  roles: ResearchRole[];
}

/** Wikidata facts of the item matched by the company's website. Every field may be absent. */
export interface ResearchFacts {
  wikidataUrl: string;
  foundedYear: number | null;
  employees: number | null;
  industries: string[];
  parent: string | null;
}

/** A recent news article that names the company (GDELT). */
export interface ResearchNewsItem {
  title: string;
  url: string;
  /** `YYYY-MM-DD`, empty when the source gave none. */
  date: string;
  domain: string;
}

/** A recently pushed public repository of the company's GitHub organisation. */
export interface ResearchRepo {
  name: string;
  url: string;
  description: string;
  /** Empty when GitHub detected none. */
  language: string;
  /** `YYYY-MM-DD` of the last push. */
  pushed: string;
}

/** The GitHub organisation linked from the company's own site (never found by name). */
export interface ResearchGithubOrg {
  login: string;
  url: string;
  description: string;
  publicRepos: number;
  /** Languages of the recent repositories, most used first. */
  languages: string[];
  /** The most recently pushed repositories (at most 5). */
  repos: ResearchRepo[];
}

/**
 * Stable code of one non-fatal research problem (the renderer owns the wording).
 * A failed source is always a warning, never a failed run.
 * - `timeBudget`: the website crawl ran out of time; `detail` = pages checked.
 * - `portNotAllowed`: a page link used a non-web port and was skipped; `source` = page.
 * - `robotsDisallowed`: the site's robots.txt forbids reading a page, so it was skipped; `source` = page.
 * - `robotsUnreadable`: robots.txt could not be read, so a page was not visited; `source` = page.
 * - `pageFailed`: a page could not be fetched; `source` = page, `detail` = reason (e.g. `HTTP 404`).
 * - `invalidWebsite`: the website address is not a valid URL.
 * - `sourceTimedOut`: a source took too long and was skipped; `source` = Wikidata, GDELT, GitHub or `job board`.
 * - `sourceFailed`: a source request failed; `source` = which (a job board is named by its id), `detail` = HTTP status or reason.
 * - `rateLimited`: a source's rate limit is used up (GitHub, GDELT); `source` = which.
 * - `ambiguousMatch`: more than one Wikidata entry matched the website, so no facts were used.
 * - `briefNoProvider`: the brief needs an AI provider and none is usable.
 * - `briefTimedOut`: the brief step ran out of time.
 * - `briefFailed`: the brief step failed; `detail` = sanitized reason.
 * - `fitNoProvider`: the fit step needs an AI provider and none is usable.
 * - `fitNoResume`: the fit step needs a résumé and the user has none.
 * - `fitTimedOut`: the fit step ran out of time.
 * - `fitFailed`: the fit step failed; `detail` = sanitized reason.
 */
export type ResearchWarningCode =
  | 'timeBudget'
  | 'portNotAllowed'
  | 'robotsDisallowed'
  | 'robotsUnreadable'
  | 'pageFailed'
  | 'invalidWebsite'
  | 'sourceTimedOut'
  | 'sourceFailed'
  | 'rateLimited'
  | 'ambiguousMatch'
  | 'briefNoProvider'
  | 'briefTimedOut'
  | 'briefFailed'
  | 'fitNoProvider'
  | 'fitNoResume'
  | 'fitTimedOut'
  | 'fitFailed';

/** A non-fatal research problem. `source` and `detail` are untranslated diagnostics shown as-is. */
export interface ResearchWarning {
  code: ResearchWarningCode;
  /** What it is about: a source name or a page (`host/path`). */
  source?: string;
  /** Short diagnostic: HTTP status, count or sanitized reason. */
  detail?: string;
}

/** Everything one research run found about a saved company. Absent parts are `null` / empty and explained by `warnings`. */
export interface CompanyResearch {
  /** Epoch ms of the run. */
  fetchedAt: number;
  /** The website that was researched. */
  website: string;
  /** Pages of the company's site that were read. */
  pagesVisited: string[];
  brief: ResearchBrief | null;
  fit: ResearchFit | null;
  openRoles: ResearchOpenRoles | null;
  facts: ResearchFacts | null;
  news: ResearchNewsItem[];
  github: ResearchGithubOrg | null;
  warnings: ResearchWarning[];
  /**
   * Set when this run produced no brief or fit and the ones shown were kept from an earlier run:
   * the epoch ms they were generated. Every other section is fresh as of `fetchedAt`.
   */
  aiFetchedAt?: number | null;
  /**
   * Primary language subtag of the company site's home page (`de` for `de-DE`), read from
   * `<html lang>` during the crawl. Null when unreadable or in research cached before this field.
   */
  siteLanguage?: string | null;
}

/**
 * Company-research namespace: on-demand research of one saved company (its own
 * site, open roles, Wikidata facts, GDELT news, GitHub organisation, an AI brief
 * and a résumé fit), cached in the company-contacts store. Company facts only:
 * no people profiling, no social or review sites, no guessed addresses.
 */
export interface CompanyResearchContract {
  /**
   * Research a saved company now and cache the result; running again refreshes
   * it (`company_research_run` in
   * `apps/desktop/src-tauri/src/commands/company_research.rs`). Needs a saved
   * company with a website; rejects otherwise. Every source is best-effort: a
   * failure is a warning in the result, not an error. The whole run is bounded
   * by one deadline. `resumeId` picks the résumé the fit compares; it falls
   * back to the default document.
   */
  run(companyId: number, resumeId?: string): Promise<CompanyResearch>;

  /** The cached research of a saved company, or `null` if it was never run (`company_research_get`). */
  get(companyId: number): Promise<CompanyResearch | null>;

  /**
   * The cached brief of a saved company translated into `language` (a BCP-47 primary subtag such as
   * `en`) by the active AI provider (`company_research_translate_brief`). Not stored. Rejects when
   * there is no cached brief or no usable provider. Hook source links are kept as-is.
   */
  translateBrief(companyId: number, language: string): Promise<ResearchBrief>;
}

export const COMPANY_RESEARCH_CHANNELS = {
  run: 'company_research:run',
  get: 'company_research:get',
  translateBrief: 'company_research:translate_brief',
} as const;
