import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { AchievementFactSaveRequest } from '@ajh/shared/ipc';
import { AchievementFactSaveSchema } from '@ajh/shared/schemas';

import { useAppClient } from '@/providers/AppClientProvider';

import { keys } from '../query-client';

/** Every stored achievement fact, sorted by company, title, then creation time. */
export const useAchievementFacts = () => {
  const api = useAppClient();
  return useQuery({
    queryKey: keys.achievementFacts.all,
    queryFn: () => api.achievementFacts.list(),
  });
};

/** Create (no `id`) or update (with `id`) a fact; the caps are checked before IPC and again in Rust. */
export const useSaveAchievementFact = () => {
  const api = useAppClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (req: AchievementFactSaveRequest) =>
      api.achievementFacts.save(AchievementFactSaveSchema.parse(req)),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.achievementFacts.all }),
  });
};

/** Delete a fact. Optimistic: dropped from the cached list at once, restored if the backend fails. */
export const useRemoveAchievementFact = () => {
  const api = useAppClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.achievementFacts.remove(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: keys.achievementFacts.all });
      const previous = qc.getQueryData(keys.achievementFacts.all);
      qc.setQueryData<Array<{ id: string }>>(keys.achievementFacts.all, (old) =>
        (old ?? []).filter((f) => f.id !== id)
      );
      return { previous };
    },
    onError: (_err, _id, ctx) => qc.setQueryData(keys.achievementFacts.all, ctx?.previous),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.achievementFacts.all }),
  });
};
