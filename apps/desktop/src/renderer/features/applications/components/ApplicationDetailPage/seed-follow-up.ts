import { OUTREACH_DRAFT_DEFAULTS, useOutreachDraftStore } from '@/store/session-store';

/**
 * Pre-select the follow-up purpose in the Outreach helper. A draft already held for THIS
 * job is the user's own and is left alone; another job's draft is replaced WHOLE (the
 * slice is shallow-merged, so patching only `jobUrl` would carry its recipient, draft and
 * channel over). A run still generating is never clobbered: the modal then opens as-is.
 */
export function seedFollowUpOutreach(jobUrl: string) {
  const { outreachDraft, setOutreachDraft } = useOutreachDraftStore.getState();
  if (outreachDraft.jobUrl === jobUrl || outreachDraft.generating) return;
  setOutreachDraft({ ...OUTREACH_DRAFT_DEFAULTS, jobUrl, purpose: 'follow_up' });
}
