import { useCallback, useEffect, useRef, useState } from 'react';

import type { BoardScrapeSummary } from '@ajh/shared';
import { useTranslation } from '@ajh/translations';
import type { useNotification } from '@ajh/ui';

import { sanitizeReason } from '@/components/scrape/BoardSummaryChips';
import type { Posting, ScrapeFormState, ScrapeOutcome } from '@/features/jobs/types';
import {
  fetchJob,
  useCancelJob,
  useInvalidatePostings,
  useScrapeBoards,
  useScrapeProgress,
} from '@/services';
import { useSessionStore } from '@/store/session-store';

export function useScraping(
  notify: ReturnType<typeof useNotification>,
  scrapeForm: ScrapeFormState
) {
  // Everything that describes the BACKEND job lives in the session store
  // (`JobsSlice`), not in this hook: the Rust scrape outlives a route change, so
  // component-local state meant navigating away orphaned an uncancellable run,
  // lost its diagnostics, and reset the replace/append bookkeeping — which then
  // made the next "Show more" wipe the persisted postings.
  const setJobs = useSessionStore((s) => s.setJobs);
  const scrapeJobId = useSessionStore((s) => s.jobs.scrapeJobId);
  const scrapeOutcome = useSessionStore((s) => s.jobs.scrapeOutcome);
  // `scraping` stays LOCAL and derived — never a stored field of its own, which
  // could desync from the job id it describes. It is seeded from the surviving
  // job id so a remount mid-scrape shows the progress strip and Cancel again;
  // the watchdog below reconciles it against the job tracker.
  const [scraping, setScraping] = useState(
    () => useSessionStore.getState().jobs.scrapeJobId !== null
  );
  // Transient display buffer only: the backend posting cache plus the throttled
  // `invalidatePostings` in JobsPage rehydrate the list on remount, so this does
  // NOT need to survive navigation.
  const [livePostings, setLivePostings] = useState<Posting[]>([]);
  // Completion/failure events can arrive before startScrape records the jobId
  // (the backend spawns the task and streams events before invoke resolves).
  // Buffer those here — a per-invoke buffer cannot outlive the call it serves,
  // so it stays local.
  const pendingFinishRef = useRef<Map<string, ScrapeOutcome>>(new Map());

  const { t } = useTranslation();
  const scrapeBoards = useScrapeBoards();
  const cancelJob = useCancelJob();
  const invalidatePostings = useInvalidatePostings();
  // Live boards-done/total fraction (0..1) for the in-flight scrape; null until
  // the first board completes and after the scrape ends (scrapeJobId → null).
  // On the default single-board config the only event fires as the run ends,
  // and a remount always resets this to null (see `useScrapeProgress`) — so on
  // its own this stays null for the whole run after a route change.
  const liveScrapeProgress = useScrapeProgress(scrapeJobId);
  // Backend-persisted fallback for the gap above. `job_progress` (Rust) writes
  // the SAME fraction into `JobRecord.progress` that the `scrape:progress`
  // event carries (commands/scrape.rs) — not a guess, just a durable copy the
  // watchdog below already fetches. Reset whenever the tracked job changes.
  const [backendProgress, setBackendProgress] = useState<number | null>(null);
  // Prefer the live event (lower latency) once one has arrived this mount;
  // otherwise fall back to the last polled backend value.
  const scrapeProgress = liveScrapeProgress ?? backendProgress;

  const doScrape = async (form: ScrapeFormState, amount: number, replace: boolean) => {
    const res = (await scrapeBoards.mutateAsync({
      boards: form.boards,
      queries: form.queries,
      locations: form.locations.map((l) => ({
        location: l.location,
        ...(l.countryCode ? { countryCode: l.countryCode } : {}),
      })),
      ...(form.latitude != null ? { latitude: form.latitude } : {}),
      ...(form.longitude != null ? { longitude: form.longitude } : {}),
      ...(form.radiusKm > 0 ? { radiusKm: form.radiusKm } : {}),
      amount,
      ...(replace ? { replace: true } : {}),
      ...(form.dateFilter ? { dateFilter: form.dateFilter } : {}),
      ...(form.companies.length > 0 ? { companies: form.companies } : {}),
      ...(form.workTypes.length > 0 ? { workTypes: form.workTypes } : {}),
    } as Parameters<typeof scrapeBoards.mutateAsync>[0])) as { jobId: string; error?: string };
    return res;
  };

  const startScrape = async (amountOverride?: number, formOverride?: Partial<ScrapeFormState>) => {
    // `formOverride` carries a value committed in the same tick as the click (a
    // typed-but-unentered title), which this render's `scrapeForm` cannot hold yet.
    const form: ScrapeFormState = formOverride ? { ...scrapeForm, ...formOverride } : scrapeForm;
    // "Show more" (#36) re-runs with a larger amount; the search signature is
    // unchanged so scraped postings are NOT cleared and the extra pages append.
    const amount = amountOverride ?? form.amount;
    setScraping(true);
    pendingFinishRef.current.clear();

    // When the search target changes, drop the previously scraped jobs so the
    // list reflects the new query rather than accumulating across searches.
    // For "Show more" (same signature) keep existing results so the list
    // doesn't jump to the top.
    const signature = [
      [...form.boards].sort().join(','),
      // Each title/place (with its market) is part of the target, so adding or
      // removing one is a NEW search that replaces rather than appends.
      JSON.stringify(form.queries.map((q) => q.trim().toLowerCase())),
      JSON.stringify(
        form.locations.map((l) => [l.location.trim().toLowerCase(), l.countryCode ?? ''])
      ),
      // Geo fields: a geo-different search (same keywords, different country /
      // coordinates / radius) targets a different market, so it must REPLACE the
      // stale results rather than append to them.
      form.latitude ?? '',
      form.longitude ?? '',
      form.radiusKm ?? '',
      form.dateFilter ?? '',
      form.companies.slice().sort().join(','),
      form.workTypes.slice().sort().join(','),
    ].join('|');
    // Read through getState(): the signature of the search the DISPLAYED
    // postings came from, which survives a route change. Compared against a
    // freshly-mounted `''` every navigation made "Show more" send replace:true
    // and destroy the user's result set.
    const replace = signature !== useSessionStore.getState().jobs.lastSearchSignature;
    setJobs({
      scrapeOutcome: null,
      lastSearchSignature: signature,
      replacePending: replace,
      // A genuinely NEW search (not "Show more") re-seeds the command bar's
      // view-only work-type control to the scrape-time selection that
      // actually produced this result set — otherwise the control reads
      // "Any" while the backend silently narrowed to e.g. Remote, which is a
      // false statement about what's on screen. Gated on `replace`, not
      // every call: "Show more" reuses the identical scrapeForm (same
      // signature), so re-seeding there would also stomp a view-only
      // selection the user made mid-session (e.g. widening to Hybrid too)
      // for zero benefit — the value would be unchanged anyway.
      ...(replace ? { workTypes: form.workTypes } : {}),
    });

    const prevJobId = useSessionStore.getState().jobs.scrapeJobId;
    if (prevJobId) {
      setJobs({ scrapeJobId: null });
      try {
        await cancelJob.mutateAsync(prevJobId);
      } catch {
        // best-effort
      }
    }

    try {
      const res = await doScrape(form, amount, replace);

      if (res.error) {
        setScraping(false);
        setJobs({ scrapeOutcome: { ok: false, note: res.error } });
        notify.error({ message: res.error });
        return;
      }

      setJobs({ scrapeJobId: res.jobId });

      // If the job already finished during the invoke round-trip, apply it now.
      const buffered = pendingFinishRef.current.get(res.jobId);
      if (buffered) {
        pendingFinishRef.current.delete(res.jobId);
        finishScrape(res.jobId, buffered);
      }
    } catch (err) {
      setScraping(false);
      setJobs({
        scrapeOutcome: { ok: false, note: err instanceof Error ? err.message : String(err) },
      });
      notify.error({ message: err instanceof Error ? err.message : 'Scraping failed.' });
    }
  };

  const cancelScrape = async () => {
    setScraping(false);
    // getState(), not the subscribed value: this handler can run on a mount that
    // never started the scrape it is cancelling (the user navigated away and
    // back), and it must cancel whatever is actually in flight right now.
    const jobId = useSessionStore.getState().jobs.scrapeJobId;
    setJobs({ scrapeOutcome: null, scrapeJobId: null });
    if (jobId) {
      try {
        await cancelJob.mutateAsync(jobId);
      } catch {
        // Best-effort — UI is already reset.
      }
    }
  };

  /**
   * Reset scraping state once the active job finishes/fails. Idempotent and
   * keyed by jobId, so the event path and the watchdog poll can both call it
   * safely — only the first one for the active job takes effect.
   *
   * `summaries` is written under the SAME identity guard (the watchdog recovery
   * path); the event path leaves it undefined because JobsPage owns the
   * translated per-board strip. `failureNote` rides alongside it so the
   * watchdog's own failure recovery (below) can restore an explanation the same
   * way the event path does — omitted (`undefined`), it defaults to clearing
   * the note, matching the prior always-null behavior for the success case.
   */
  const finishScrape = useCallback(
    (
      jobId: string,
      outcome: ScrapeOutcome,
      summaries?: BoardScrapeSummary[],
      failureNote?: string | null
    ) => {
      if (!jobId || jobId !== useSessionStore.getState().jobs.scrapeJobId) return;
      setJobs({
        scrapeJobId: null,
        scrapeOutcome: outcome,
        ...(summaries
          ? { scrapeSummaries: summaries, scrapeFailureNote: failureNote ?? null }
          : {}),
      });
      setScraping(false);
    },
    [setJobs]
  );

  /**
   * Handle a completion/failure event. If it arrives before startScrape has
   * recorded the jobId (a fast scrape can finish during the invoke round-trip),
   * buffer it so startScrape can apply it once the id is known.
   */
  const noteScrapeFinished = (jobId: string, outcome: ScrapeOutcome) => {
    if (!jobId) return;
    if (jobId === useSessionStore.getState().jobs.scrapeJobId) finishScrape(jobId, outcome);
    else pendingFinishRef.current.set(jobId, outcome);
  };

  // Watchdog: streamed events can be dropped (async listener churn, missed
  // emits) and are not delivered at all while JobsPage is unmounted. Poll the
  // job tracker — the authoritative terminal state — so a finished scrape can
  // never leave the UI stuck "searching". Because `scrapeJobId` now comes from
  // the store, this re-arms on remount and settles a job that ended while the
  // user was on another route.
  useEffect(() => {
    if (!scrapeJobId) return;
    let cancelled = false;
    setBackendProgress(null);
    const check = async () => {
      try {
        const job = (await fetchJob(scrapeJobId)) as {
          status?: string;
          progress?: number;
          error?: string;
          result?: { boards?: BoardScrapeSummary[] };
        } | null;
        if (cancelled || !job?.status) return;
        // Seed/refresh the fallback used above regardless of terminal status —
        // a 'failed'/'cancelled' tick still wants the last-known fraction for
        // the instant before `finishScrape` clears `scrapeJobId`.
        if (typeof job.progress === 'number') setBackendProgress(job.progress);
        if (job.status === 'completed') {
          // The tracker keeps the same `{ count, boards }` payload the
          // `job.completed` EVENT carries, so a scrape that finished while the
          // page was unmounted (no subscription, no event) still gets its
          // per-board diagnostics back instead of an unexplained empty result.
          const boards = job.result?.boards;
          finishScrape(scrapeJobId, { ok: true }, Array.isArray(boards) ? boards : undefined);
          // The live `job.completed` handler in JobsPage invalidates the
          // postings cache unconditionally; this recovery path is the only
          // other place a scrape settles, so it needs the same call — a 30s
          // `staleTime` otherwise leaves the pre-scrape (possibly empty) list
          // on screen after navigating back.
          void invalidatePostings();
        } else if (job.status === 'failed') {
          // Sanitize here — this is the ONLY path that writes a raw backend
          // error into `scrapeOutcome`/`scrapeFailureNote`; the live event
          // path (JobsPage) already runs `ev.data` through `sanitizeReason`
          // before it reaches the store, and a raw Rust error can carry a
          // filesystem path or hostname (AGENTS.md path-privacy rule).
          const sanitized = sanitizeReason(job.error ?? t('jobs.scrapeFailed'));
          // Restore the chip strip's explanation the same way the live path
          // does (`scrapeSummaries: [], scrapeFailureNote: sanitized`) — a
          // scrape that fails while the user is elsewhere otherwise comes back
          // to an empty strip with no note at all.
          finishScrape(scrapeJobId, { ok: false, note: sanitized }, [], sanitized);
        } else if (job.status === 'cancelled') finishScrape(scrapeJobId, { ok: false });
      } catch {
        // Transient — retry on the next tick.
      }
    };
    // Leading call: without it the first tick was a full 2.5s after mount, so
    // a remount mid-scrape showed a false 0% for that whole window even though
    // the backend fraction was available immediately.
    void check();
    const id = setInterval(() => void check(), 2500);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [scrapeJobId, finishScrape, invalidatePostings, t]);

  return {
    noteScrapeFinished,
    scraping,
    scrapeJobId,
    scrapeProgress,
    scrapeOutcome,
    livePostings,
    setLivePostings,
    startScrape,
    cancelScrape,
  };
}
