import { z } from 'zod';

// Caps for an achievement fact. Rust (`achievement_facts/`) is the only enforcer and
// re-checks after trimming and stripping control characters; these mirror it so the
// form can reject early. Keep the numbers in step with the store's `MAX_*_CHARS`.
export const ACHIEVEMENT_FACT_MIN_COMPANY = 2;
export const ACHIEVEMENT_FACT_MAX_COMPANY = 120;
export const ACHIEVEMENT_FACT_MAX_TITLE = 120;
export const ACHIEVEMENT_FACT_MAX_TEXT = 300;

// Create (no `id`) or update (with `id`) one achievement fact.
export const AchievementFactSaveSchema = z.object({
  id: z.string().optional(),
  company: z.string().trim().min(ACHIEVEMENT_FACT_MIN_COMPANY).max(ACHIEVEMENT_FACT_MAX_COMPANY),
  title: z.string().trim().max(ACHIEVEMENT_FACT_MAX_TITLE),
  text: z.string().trim().min(1).max(ACHIEVEMENT_FACT_MAX_TEXT),
});
