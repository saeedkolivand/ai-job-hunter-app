import { create } from 'zustand';

import type { ReferralChannel, ReferralPurpose } from '@ajh/shared/ipc';

/** The four Outreach purposes — every `ReferralPurpose` except the referral ask. */
export type OutreachPurpose = Exclude<ReferralPurpose, 'referral'>;

/**
 * The Referral modal's most recent draft run (rule 16): the stream is
 * renderer-driven, so it keeps writing here after the modal unmounts and the
 * reopened modal for the same job (`jobUrl`) shows it in flight or finished.
 */
export interface ReferralDraftSlice {
  jobUrl: string;
  personName: string;
  personRole: string;
  channel: ReferralChannel;
  draft: string;
  generating: boolean;
  error: string | null;
}

export const REFERRAL_DRAFT_DEFAULTS: ReferralDraftSlice = {
  jobUrl: '',
  personName: '',
  personRole: '',
  channel: 'linkedin_message',
  draft: '',
  generating: false,
  error: null,
};

interface ReferralDraftStore {
  referralDraft: ReferralDraftSlice;
  setReferralDraft: (patch: Partial<ReferralDraftSlice>) => void;
  resetReferralDraft: () => void;
}

/** Memory-only, like the session store; split out to keep that file under the size cap. */
export const useReferralDraftStore = create<ReferralDraftStore>((set) => ({
  referralDraft: { ...REFERRAL_DRAFT_DEFAULTS },
  setReferralDraft: (patch) => set((s) => ({ referralDraft: { ...s.referralDraft, ...patch } })),
  resetReferralDraft: () => set({ referralDraft: { ...REFERRAL_DRAFT_DEFAULTS } }),
}));

/**
 * The Outreach modal's most recent draft run (rule 16) — same survive-navigation
 * mechanism as {@link ReferralDraftSlice}, but its own slice so an Outreach draft
 * and a referral draft for the same job never clobber each other. Keyed by
 * `jobUrl` + `purpose` + `channel`.
 */
export interface OutreachDraftSlice {
  jobUrl: string;
  purpose: OutreachPurpose;
  personName: string;
  personRole: string;
  channel: ReferralChannel;
  draft: string;
  generating: boolean;
  error: string | null;
}

export const OUTREACH_DRAFT_DEFAULTS: OutreachDraftSlice = {
  jobUrl: '',
  purpose: 'recruiter',
  personName: '',
  personRole: '',
  channel: 'email',
  draft: '',
  generating: false,
  error: null,
};

interface OutreachDraftStore {
  outreachDraft: OutreachDraftSlice;
  setOutreachDraft: (patch: Partial<OutreachDraftSlice>) => void;
  resetOutreachDraft: () => void;
}

export const useOutreachDraftStore = create<OutreachDraftStore>((set) => ({
  outreachDraft: { ...OUTREACH_DRAFT_DEFAULTS },
  setOutreachDraft: (patch) => set((s) => ({ outreachDraft: { ...s.outreachDraft, ...patch } })),
  resetOutreachDraft: () => set({ outreachDraft: { ...OUTREACH_DRAFT_DEFAULTS } }),
}));
