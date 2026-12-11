import { invoke } from '@tauri-apps/api/core';

import type { ResumeBestFit } from '@ajh/shared';
import type {
  JobResumePickSetRequest,
  MatchBestFitRequest,
  MatchResumeRequest,
  MatchTextRequest,
  ResumeTrimSuggestionsRequest,
} from '@ajh/shared/schemas';

export const match = {
  resume: (req: MatchResumeRequest) => invoke('match_resume', { req }),
  text: (req: MatchTextRequest) => invoke('match_resume_text', { req }),
  trimSuggestions: (req: ResumeTrimSuggestionsRequest) =>
    invoke('resume_trim_suggestions', { req }),
  bestFit: (req: MatchBestFitRequest) => invoke<ResumeBestFit>('match_best_fit', { req }),
  getPick: (jobUrl: string) => invoke<string | null>('job_resume_pick_get', { jobUrl }),
  setPick: (req: JobResumePickSetRequest) => invoke<void>('job_resume_pick_set', { req }),
  clearPick: (jobUrl: string) => invoke<void>('job_resume_pick_clear', { jobUrl }),
};
