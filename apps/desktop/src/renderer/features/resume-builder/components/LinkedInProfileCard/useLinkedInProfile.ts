import { detectLanguages } from '@ajh/shared/language-detection';
import { useTranslation } from '@ajh/translations';

import { generateLinkedInProfile } from '@/lib/generate';
import { useLinkedInProfileStore } from '@/store/session-store';

interface Params {
  /** The default résumé the suggestions are generated from; keys the session-held run. */
  resumeId: string;
  resume: string;
  model: string;
  canUse: boolean;
}

/** The backend's raw transport failure (`Stream error: …`) is not user-facing; localize it. */
const STREAM_ERROR_PREFIX = 'Stream error';

// The latest started run. Module-level (not a per-mount ref) so the stream outlives
// the Résumé builder page (AGENTS.md rule 16); late writes from a superseded run are dropped.
let current: AbortController | null = null;

const store = () => useLinkedInProfileStore.getState();

/**
 * Streams LinkedIn headline / About / role-bullet suggestions into the session
 * store, so the run survives navigating away and a remounted card shows it in
 * flight or finished (same mechanism as `useReferralDraft`, on its own slice).
 * The form inputs live in the same slice. Nothing is persisted.
 */
export function useLinkedInProfile({ resumeId, resume, model, canUse }: Params) {
  const { t } = useTranslation();
  const slice = useLinkedInProfileStore((s) => s.linkedInProfile);
  const mine = slice.resumeId === resumeId;
  const raw = mine ? slice.raw : '';
  const generating = mine && slice.generating;
  const error = mine ? slice.error : null;

  const canGenerate =
    canUse &&
    resumeId !== '' &&
    resume.trim().length > 0 &&
    slice.targetRole.trim().length > 0 &&
    !generating;

  const write = (c: AbortController, patch: Partial<typeof slice>) => {
    if (current === c) store().setLinkedInProfile(patch);
  };

  const abort = () => {
    current?.abort();
    if (mine) store().setLinkedInProfile({ generating: false });
  };

  const generate = async () => {
    if (!canGenerate) return;
    current?.abort();
    const controller = new AbortController();
    current = controller;
    store().setLinkedInProfile({ resumeId, raw: '', generating: true, error: null });
    try {
      const text = await generateLinkedInProfile({
        resume,
        targetRole: slice.targetRole.trim(),
        currentProfile: slice.currentProfile.trim() || undefined,
        model,
        // ISO 639-1 code (not the display name) so `safeLocale` downstream doesn't collapse it to 'en'.
        locale: detectLanguages(resume, '').resume,
        onToken: (tok) => write(controller, { raw: store().linkedInProfile.raw + tok }),
        signal: controller.signal,
      });
      write(controller, { raw: text });
    } catch (err) {
      // An explicit abort is not an error to surface.
      if (!controller.signal.aborted) {
        write(controller, {
          error:
            err instanceof Error && !err.message.startsWith(STREAM_ERROR_PREFIX)
              ? err.message
              : t('build.linkedin.streamError'),
        });
      }
    } finally {
      write(controller, { generating: false });
    }
  };

  return {
    targetRole: slice.targetRole,
    currentProfile: slice.currentProfile,
    setTargetRole: (targetRole: string) => store().setLinkedInProfile({ targetRole }),
    setCurrentProfile: (currentProfile: string) => store().setLinkedInProfile({ currentProfile }),
    raw,
    generating,
    error,
    canGenerate,
    generate,
    abort,
  };
}
