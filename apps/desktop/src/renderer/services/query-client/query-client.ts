import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

import type { LookupPlace } from '@ajh/shared';

import { errorClass } from '@/lib/error-class';

/**
 * Named duration constants for React Query staleTime / gcTime / refetchInterval.
 * All values are in milliseconds. Co-locate here so every service hook references
 * the same semantic constant rather than a bare magic number.
 *
 *   SHORT         10 s  — fast-moving data (embedding status)
 *   POLLING_STALE 20 s  — paired with 30 s refetchInterval (health / metrics)
 *   MEDIUM        30 s  — default; board/bridge polling; provider key check
 *   LONG          60 s  — AI model list (changes rarely mid-session)
 *   VERY_LONG      5 min — gc default; provider models
 *   TEN_MIN       10 min — match scores; changelog (expensive, rarely stale)
 *   INFINITE       ∞    — React Query sentinel: never stale / never GC'd (session-lifetime cache)
 */
export const QUERY_TIMES = {
  SHORT: 10_000,
  POLLING_STALE: 20_000,
  MEDIUM: 30_000,
  LONG: 60_000,
  VERY_LONG: 300_000,
  TEN_MIN: 600_000,
  INFINITE: Infinity,
} as const;

/**
 * Shared QueryClient for the renderer.
 *
 * Tuned for a local-first desktop app (applies equally to Electron, Tauri, or a
 * future web deployment backed by a local runtime):
 *   - refetchOnWindowFocus: false  — desktop windows receive spurious focus events
 *                                    (tray clicks, modals, dialogs) that would cause
 *                                    unnecessary refetches on every interaction.
 *   - refetchOnReconnect: false    — data comes from the local runtime, not a remote
 *                                    server; a "reconnect" event is not meaningful.
 *   - staleTime: 30s               — backend calls are cheap but not free; avoids
 *                                    redundant fetches on every component mount.
 *   - gcTime: 5min                 — keep cached data longer to prevent loading flashes
 *                                    when navigating between pages.
 *   - retry: 1                     — backend errors are usually deterministic;
 *                                    one retry is sufficient.
 */
export const queryClient = new QueryClient({
  // Failed queries/mutations reach the diagnostics log (console.warn is bridged
  // to the log file by log-bridge.ts). Only the key's namespace and the error's
  // CLASS are logged: later key segments can carry user input (a search query),
  // and messages can embed personal data (see `errorClass`). The Rust side logs
  // its own half of each failed command.
  queryCache: new QueryCache({
    onError: (error, query) =>
      console.warn(`[query] ${String(query.queryKey[0])} failed: ${errorClass(error)}`),
  }),
  mutationCache: new MutationCache({
    onError: (error, _vars, _result, mutation) =>
      console.warn(
        `[mutation] ${String(mutation.options.mutationKey?.[0] ?? 'unkeyed')} failed: ${errorClass(error)}`
      ),
  }),
  defaultOptions: {
    queries: {
      staleTime: QUERY_TIMES.MEDIUM,
      gcTime: QUERY_TIMES.VERY_LONG,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      retry: 1,
    },
    mutations: {
      retry: 0,
    },
  },
});

/** Query key factory — keeps cache keys consistent and co-located. */
export const keys = {
  system: {
    health: ['system', 'health'] as const,
    version: ['system', 'version'] as const,
    protocolVersion: ['system', 'protocolVersion'] as const,
    platform: ['system', 'platform'] as const,
    metrics: ['system', 'metrics'] as const,
    checkBrowser: ['system', 'checkBrowser'] as const,
    launchAtLogin: ['system', 'launchAtLogin'] as const,
    accent: ['system', 'accent'] as const,
    agentCliInfo: ['system', 'agentCliInfo'] as const,
  },
  jobs: { all: ['jobs'] as const, detail: (id: string) => ['jobs', id] as const },
  ai: {
    models: ['ai', 'models'] as const,
    capabilities: ['ai', 'capabilities'] as const,
    embeddingStatus: ['ai', 'embeddingStatus'] as const,
    spend: ['ai', 'spend'] as const,
    // Backend-owned active generation provider config (task #16).
    activeConfig: ['ai', 'activeConfig'] as const,
    // Per-stage model overrides — a separate row set from `activeConfig`, so a
    // separate key: changing one stage must not invalidate the active config.
    stageOverrides: ['ai', 'stageOverrides'] as const,
    // Web-search backend settings (SearXNG-compatible server URL) for company research.
    searchSettings: ['ai', 'searchSettings'] as const,
  },
  documents: {
    all: ['documents'] as const,
    text: (id: string) => ['documents', 'text', id] as const,
  },
  jobPreferences: { all: ['jobPreferences'] as const },
  contactProfile: { all: ['contactProfile'] as const },
  portablePrefs: { all: ['portablePrefs'] as const },
  postings: {
    all: ['postings'] as const,
    interactions: (type?: string) => ['postings', 'interactions', type] as const,
    resolve: (url: string) => ['postings', 'resolve', url] as const,
    // Unused: `useHybridSearch`/`usePostingsSearch` (features/jobs/hooks) are
    // `useMutation`s, not `useQuery`s — a search-as-you-type action has no
    // cache to key. Kept in case a future cached "recent searches" read wants it.
    hybridSearch: (query: string) => ['postings', 'hybridSearch', query] as const,
  },
  credentials: { all: ['credentials'] as const },
  privacy: { crashReporting: ['privacy', 'crashReporting'] as const },
  cliAgents: { all: ['cliAgents'] as const },
  autopilot: {
    all: ['autopilot'] as const,
    detail: (id: string) => ['autopilot', id] as const,
    /**
     * Deliberately a CHILD of `autopilot.all` (`['autopilot']`), not a sibling
     * top-level key. `invalidateQueries({ queryKey })` matches by PREFIX, so
     * every existing autopilot invalidation — run complete, create, update,
     * delete, pause, resume, all of which invalidate `autopilot.all` today —
     * refreshes this list too, for free, with zero extra wiring. That prefix
     * relationship IS the entire "updates automatically as autopilots discover
     * new jobs" requirement; there is no separate invalidation to add or keep
     * in sync as new autopilot mutations are added later.
     *
     * Can never collide with `detail(id)`: `id` is always a real autopilot's
     * `_id` (a uuid v4), which can never equal the literal string
     * `'bestMatches'`.
     */
    bestMatches: ['autopilot', 'bestMatches'] as const,
  },
  aiGenerations: { all: ['aiGenerations'] as const },
  insights: { outcomes: ['insights', 'outcomes'] as const },
  export: {
    atsView: (path: string) => ['export', 'atsView', path] as const,
    /** One rendered preview — the whole request is the key (text, template, locale, …). */
    preview: (params: object | null) => ['export', 'preview', params] as const,
  },
  achievementFacts: { all: ['achievementFacts'] as const },
  referrals: {
    all: ['referrals'] as const,
    list: (jobUrl?: string) => ['referrals', jobUrl ?? null] as const,
  },
  match: {
    score: (resumeId: string | null, jobId: string) => ['match', resumeId, jobId] as const,
    /** Content-addressed on the job-ad TEXT itself (not an id) — the Score
     *  tab's ad-hoc `match:text` path, for a caller with no `PostingsCache`
     *  id. Repeated opens of the SAME posting text under the SAME semantic
     *  preference share this key, mirroring `score`'s per-job reuse. The
     *  `semanticScoring` flag is part of the key (mirrors `useJobMatchScore`'s
     *  inline `['match', resumeId, jobId, semanticScoring]`) — without it a
     *  keyword-only result cached under one preference would be served back
     *  under the other. */
    textScore: (resumeId: string | null, jobText: string, semanticScoring: boolean) =>
      ['match', 'text', resumeId, jobText, semanticScoring] as const,
    /** Prefix of every best-fit result — invalidated when the base set or a pick changes. */
    bestFitAll: ['match', 'bestFit'] as const,
    /** Which base résumé stands for one posting (per-job pick or best score). */
    bestFit: (jobId: string, jobUrl: string | undefined, semanticScoring: boolean) =>
      ['match', 'bestFit', jobId, jobUrl ?? null, semanticScoring] as const,
    /** The sticky per-job résumé pick, keyed by the job url. */
    pick: (jobUrl: string) => ['match', 'pick', jobUrl] as const,
  },
  updater: { changelog: ['updater', 'changelog'] as const },
  applications: {
    all: ['applications'] as const,
    detail: (id: string) => ['applications', id] as const,
  },
  extensionBridge: {
    status: ['extensionBridge', 'status'] as const,
    autofill: ['extensionBridge', 'autofill'] as const,
    aiAssist: ['extensionBridge', 'aiAssist'] as const,
    autoTrack: ['extensionBridge', 'autoTrack'] as const,
  },
  emailWatch: {
    status: ['emailWatch', 'status'] as const,
  },
  sync: {
    status: ['sync', 'status'] as const,
  },
  notifications: { all: ['notifications'] as const },
  boards: {
    catalog: ['boards', 'catalog'] as const,
    health: ['boards', 'health'] as const,
  },
  scrapingSettings: { all: ['scrapingSettings'] as const },
  discovery: {
    all: ['discovery'] as const,
    search: (query: string) => ['discovery', 'search', query] as const,
    watched: ['discovery', 'watched'] as const,
  },
  // Nearby companies (OSM/Overpass): one cached search per submitted request,
  // one cached contact lookup per website + company name + place.
  nearbyCompanies: {
    search: (lat: number, lon: number, radiusKm: number, category: string) =>
      ['nearbyCompanies', 'search', lat, lon, radiusKm, category] as const,
  },
  companyContacts: {
    all: ['companyContacts'] as const,
    list: ['companyContacts', 'list'] as const,
    lookup: (website: string, companyName: string, place?: LookupPlace) =>
      ['companyContacts', 'lookup', website, companyName, place ?? null] as const,
  },
  companyOverview: {
    all: ['companyOverview'] as const,
    detail: (name: string) => ['companyOverview', 'detail', name] as const,
    suggest: (name: string) => ['companyOverview', 'suggest', name] as const,
  },
  companyResearch: {
    all: ['companyResearch'] as const,
    detail: (companyId: number) => ['companyResearch', 'detail', companyId] as const,
    run: (companyId: number) => ['companyResearch', 'run', companyId] as const,
    translatedBrief: (companyId: number, aiFetchedAt: number, language: string) =>
      ['companyResearch', 'translatedBrief', companyId, aiFetchedAt, language] as const,
  },
  // Staged résumé pipeline. `runsForJob` is the per-posting history (≤3, the
  // backend's own retention) and `run` one run's detail — separate keys because
  // a `resolveFabrication` invalidates ONE run's detail while the list's
  // summaries are unchanged.
  pipeline: {
    all: ['pipeline'] as const,
    run: (runId: string) => ['pipeline', 'run', runId] as const,
    runsForJob: (jobUrl: string) => ['pipeline', 'runsForJob', jobUrl] as const,
  },
} as const;

/**
 * Refresh every read derived from the applications table: the applications
 * queries plus the Insights report, which the backend recomputes from them.
 * Use this wherever an application is created, changed or removed.
 */
export const invalidateApplications = (qc: QueryClient) => {
  void qc.invalidateQueries({ queryKey: keys.applications.all });
  void qc.invalidateQueries({ queryKey: keys.insights.outcomes });
  void qc.invalidateQueries({ queryKey: keys.companyOverview.all });
};
