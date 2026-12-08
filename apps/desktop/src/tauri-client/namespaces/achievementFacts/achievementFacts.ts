import { invoke } from '@tauri-apps/api/core';

import type { AchievementFactSaveRequest } from '@ajh/shared';

export const achievementFacts = {
  list: () => invoke('achievement_facts_list'),
  save: (req: AchievementFactSaveRequest) => invoke('achievement_facts_save', { req }),
  remove: (id: string) => invoke('achievement_facts_remove', { id }),
};
