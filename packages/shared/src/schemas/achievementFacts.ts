import { z } from 'zod';

// Caps for an achievement fact. Rust (`achievement_facts/`) is the only enforcer and
// re-checks after trimming and stripping control characters; these mirror it so the
// form can reject early. Keep the numbers in step with the store's `MAX_*_CHARS`.
export const ACHIEVEMENT_FACT_MIN_COMPANY = 2;
export const ACHIEVEMENT_FACT_MAX_COMPANY = 120;
export const ACHIEVEMENT_FACT_MAX_TITLE = 120;
export const ACHIEVEMENT_FACT_MAX_TEXT = 300;

// Rust cleans first (every whitespace run becomes one space, then trims) and caps the
// cleaned value, so the length checks run on that; the raw input only gets a bound
// (a char is at most 4 bytes, mirroring the store's pre-allocation refusal).
const cleaned = (v: string) => v.replace(/\s+/g, ' ').trim();
const capped = (min: number, max: number) =>
  z
    .string()
    .max(max * 4)
    .transform(cleaned)
    .pipe(z.string().min(min).max(max));

// Create (no `id`) or update (with `id`) one achievement fact.
export const AchievementFactSaveSchema = z.object({
  id: z.string().optional(),
  company: capped(ACHIEVEMENT_FACT_MIN_COMPANY, ACHIEVEMENT_FACT_MAX_COMPANY),
  title: capped(0, ACHIEVEMENT_FACT_MAX_TITLE),
  text: capped(1, ACHIEVEMENT_FACT_MAX_TEXT),
});
