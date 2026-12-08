import { filterAchievementFacts, type RoleAchievementFact } from '@ajh/prompts/generate';

import { getClient } from '../app-client';
import { errorDetail } from '../error-class';

/**
 * The user's achievement facts for the roles `resume` holds (the Rust store's filter,
 * mirrored in `@ajh/prompts`). Best-effort: a failed read yields none, so generation
 * simply has no facts to use and never fails because of them.
 */
export async function loadFactsForResume(resume: string): Promise<RoleAchievementFact[]> {
  try {
    return filterAchievementFacts(await getClient().achievementFacts.list(), resume);
  } catch (err) {
    console.warn('[loadFactsForResume] no achievement facts for this run', {
      error: errorDetail(err),
    });
    return [];
  }
}
