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

/**
 * The Résumé builder's LinkedIn-profile suggestion run (#1589, rule 16): same
 * survive-navigation mechanism as the referral/outreach slices. The form inputs
 * live here too so a remounted card restores them. `resumeId` keys the output to
 * the default résumé it was generated from. Memory-only: nothing is persisted.
 */
export interface LinkedInProfileSlice {
  resumeId: string;
  targetRole: string;
  currentProfile: string;
  /** Raw streamed model output; parsed for display by the card. */
  raw: string;
  generating: boolean;
  error: string | null;
}

export const LINKEDIN_PROFILE_DEFAULTS: LinkedInProfileSlice = {
  resumeId: '',
  targetRole: '',
  currentProfile: '',
  raw: '',
  generating: false,
  error: null,
};

interface LinkedInProfileStore {
  linkedInProfile: LinkedInProfileSlice;
  setLinkedInProfile: (patch: Partial<LinkedInProfileSlice>) => void;
  resetLinkedInProfile: () => void;
}

export const useLinkedInProfileStore = create<LinkedInProfileStore>((set) => ({
  linkedInProfile: { ...LINKEDIN_PROFILE_DEFAULTS },
  setLinkedInProfile: (patch) =>
    set((s) => ({ linkedInProfile: { ...s.linkedInProfile, ...patch } })),
  resetLinkedInProfile: () => set({ linkedInProfile: { ...LINKEDIN_PROFILE_DEFAULTS } }),
}));
