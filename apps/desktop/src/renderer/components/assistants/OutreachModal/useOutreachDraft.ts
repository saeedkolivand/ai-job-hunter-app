import { useEffect, useRef } from 'react';

import type { ResearchBrief } from '@ajh/shared';
import type { ReferralChannel } from '@ajh/shared/ipc';
import { detectLanguages } from '@ajh/shared/language-detection';
import { useTranslation } from '@ajh/translations';

import { CONNECTION_NOTE_LIMIT, generateOutreach, generateOutreachImprove } from '@/lib/generate';
import { type OutreachPurpose, useOutreachDraftStore } from '@/store/session-store';

interface Params {
  /** The job the draft belongs to; keys the session-held run (see `OutreachDraftSlice`). */
  jobUrl: string;
  purpose: OutreachPurpose;
  personName: string;
  personRole: string;
  notes: string;
  /** The effective (user-edited) job description; fenced as untrusted data in the prompt. */
  jobDesc?: string;
  /** Whole days since the application was sent, when known. */
  daysSinceApplied?: number;
  companyName: string;
  jobTitle: string;
  resume: string;
  channel: ReferralChannel;
  model: string;
  canUse: boolean;
  /** Message language (primary tag); also the stream locale. Default: the résumé's language. */
  language?: string;
  /** Cold intro: the company brief, fenced as untrusted data by the prompt. */
  companyResearch?: Pick<ResearchBrief, 'summary' | 'products' | 'techStack' | 'values' | 'hooks'>;
  /** Cold intro to a generic inbox: no person name is needed to generate. */
  nameOptional?: boolean;
  /** A saved draft to show when no run for `jobUrl` is held in the session. */
  seedDraft?: string;
}

// The latest started run. Module-level (not a per-mount ref) so the stream outlives
// the modal (AGENTS.md rule 16); late writes from a superseded/reset run are dropped.
let current: AbortController | null = null;

const store = () => useOutreachDraftStore.getState();

/** The saved form fields for `jobUrl`, so a reopened modal can restore them. */
export function readOutreachSeed(jobUrl: string) {
  const s = store().outreachDraft;
  return s.jobUrl === jobUrl ? s : null;
}

/**
 * Drafts one Outreach message for the SELECTED purpose + channel (one LLM call).
 * Streams tokens into the session store so the run survives the modal unmounting
 * and a reopened modal shows it in flight or finished (rule 16 — the same
 * mechanism as `useReferralDraft`, on its own slice). Person details are typed.
 */
export function useOutreachDraft(p: Params) {
  const { t } = useTranslation();
  const slice = useOutreachDraftStore((s) => s.outreachDraft);
  // The recipient is part of a draft's identity: a draft written for Rita is never Bob's.
  const recipient = p.personName.trim();
  const mine =
    slice.jobUrl === p.jobUrl &&
    slice.purpose === p.purpose &&
    slice.channel === p.channel &&
    slice.personName === recipient;
  // A saved draft is shown locally when the slot is another identity's (never overwritten).
  const draft = mine ? slice.draft : (p.seedDraft ?? '');
  const generating = mine && slice.generating;
  const error = mine ? slice.error : null;
  const write = (c: AbortController, patch: Partial<typeof slice>) => {
    // An aborted run (cancel / supersede / reset) must not write even a flushed stream tail.
    if (current === c && !c.signal.aborted) store().setOutreachDraft(patch);
  };

  const canGenerate =
    p.canUse &&
    (p.nameOptional || p.personName.trim().length > 0) &&
    p.resume.trim().length > 0 &&
    !generating;

  const abort = () => {
    current?.abort();
    if (mine) store().setOutreachDraft({ generating: false });
  };

  const reset = () => {
    current?.abort();
    current = null;
    store().resetOutreachDraft();
  };

  // A different purpose or channel makes the previous draft (and its connection-note
  // cap check) irrelevant: abort and clear. Skip the initial mount.
  const prevRef = useRef({ purpose: p.purpose, channel: p.channel });
  useEffect(() => {
    const prev = prevRef.current;
    if (prev.purpose === p.purpose && prev.channel === p.channel) return;
    prevRef.current = { purpose: p.purpose, channel: p.channel };
    if (store().outreachDraft.jobUrl !== p.jobUrl) return;
    current?.abort();
    current = null;
    store().resetOutreachDraft();
  }, [p.purpose, p.channel, p.jobUrl]);

  // Seed a saved draft (a reopened cold intro) into the slot only when it is empty: an
  // occupied slot holds another identity's unsaved draft, which must survive.
  useEffect(() => {
    const s = store().outreachDraft;
    if (!p.seedDraft || s.jobUrl !== '') return;
    store().setOutreachDraft({
      jobUrl: p.jobUrl,
      purpose: p.purpose,
      personName: recipient,
      personRole: p.personRole.trim(),
      channel: p.channel,
      draft: p.seedDraft,
      error: null,
    });
  }, [p.seedDraft, p.jobUrl, p.purpose, p.personRole, p.channel, recipient]);

  const base = () => ({
    purpose: p.purpose,
    personName: p.personName.trim(),
    personRole: p.personRole.trim() || undefined,
    notes: p.notes.trim() || undefined,
    jobDesc: p.jobDesc,
    daysSinceApplied: p.daysSinceApplied,
    companyName: p.companyName,
    jobTitle: p.jobTitle,
    resume: p.resume,
    companyResearch: p.companyResearch,
    language: p.language,
    format: p.channel,
    charLimit: p.channel === 'connection_note' ? CONNECTION_NOTE_LIMIT : undefined,
    model: p.model,
    // ISO 639-1 code (not the display name) so `safeLocale` downstream doesn't collapse it to 'en'.
    locale: p.language ?? detectLanguages(p.resume, '').resume,
  });

  const generate = async () => {
    if (!canGenerate) return;
    current?.abort();
    const controller = new AbortController();
    current = controller;
    store().setOutreachDraft({
      jobUrl: p.jobUrl,
      purpose: p.purpose,
      personName: p.personName.trim(),
      personRole: p.personRole.trim(),
      channel: p.channel,
      draft: '',
      generating: true,
      error: null,
    });
    try {
      const text = await generateOutreach({
        ...base(),
        onToken: (tok) => write(controller, { draft: store().outreachDraft.draft + tok }),
        signal: controller.signal,
      });
      write(controller, { draft: text });
    } catch {
      if (!controller.signal.aborted) {
        // Fixed localized text: the raw provider message is never shown.
        write(controller, { error: t('autopilot.outreach.generateError') });
      }
    } finally {
      write(controller, { generating: false });
    }
  };

  /**
   * Revise the current draft per a user instruction. The existing draft is kept
   * until the first token arrives, so a failed or aborted rewrite never destroys it.
   *
   * SECURITY: `instruction` must be user-originated.
   */
  const improve = async (instruction: string) => {
    if (!canGenerate || !draft) return;
    const snapshot = draft;
    current?.abort();
    const controller = new AbortController();
    current = controller;
    store().setOutreachDraft({
      ...(mine
        ? {}
        : {
            jobUrl: p.jobUrl,
            purpose: p.purpose,
            personName: recipient,
            personRole: p.personRole.trim(),
            channel: p.channel,
            draft: snapshot,
          }),
      generating: true,
      error: null,
    });
    let firstToken = true;
    try {
      const text = await generateOutreachImprove({
        ...base(),
        draft: snapshot,
        instruction,
        onToken: (tok) => {
          const prior = firstToken ? '' : store().outreachDraft.draft;
          firstToken = false;
          write(controller, { draft: prior + tok });
        },
        signal: controller.signal,
      });
      write(controller, { draft: text });
    } catch {
      if (!controller.signal.aborted) {
        write(controller, { error: t('autopilot.outreach.improveError') });
      }
      // Restore even after an abort (which the write guard drops): the user's draft survives.
      if (current === controller) store().setOutreachDraft({ draft: snapshot });
    } finally {
      write(controller, { generating: false });
    }
  };

  return { draft, generating, error, generate, improve, abort, canGenerate, reset };
}
