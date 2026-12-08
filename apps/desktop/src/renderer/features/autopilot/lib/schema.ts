import { z } from 'zod';

import {
  MAX_SEARCH_LOCATIONS,
  MAX_SEARCH_PAIRS,
  MAX_SEARCH_QUERIES,
  searchPairCount,
  WORK_TYPE_OPTIONS,
} from '@ajh/shared';

import type { WizardState } from '@/features/autopilot/types';

/**
 * Zod schema for the Autopilot creation wizard form — the single source of truth
 * for the in-wizard editing layer (react-hook-form + `zodResolver`). It mirrors
 * {@link WizardState} exactly so `useForm<WizardState>` and the resolver agree.
 *
 * This is deliberately NOT the IPC `AutopilotCreate` shape: `keywords` /
 * `excludeKeywords` are editable comma strings here (split on save), and an
 * empty `workTypes`/`dateFilter` are form-level sentinels that
 * {@link wizardStateToPayload} maps away. Enum controls are bounded by their own
 * widgets, so the user-failable fields are `name`, `query` and `pages` (whose
 * NumberField clamps its range but not to a whole number) — all three live on
 * step 0, which is what gates the wizard's "Next".
 *
 * `boards` has no upper bound here: the picker only toggles catalog entries and
 * a normalization effect strips unknown ids (see `StepTarget`), so the board
 * catalog itself bounds the selection. The real defense against an oversized
 * payload is the server-side registry dedup+truncate in the Rust scrape engine.
 *
 * No field uses `.default()`: the wizard always seeds complete `defaultValues`
 * (`buildDefaults` / `autopilotToWizardState`), so the schema's input and output
 * types match (a zod `.default()` input/output mismatch otherwise breaks the
 * `useForm`/`zodResolver` generics). `name` / `query` / `pages` messages are
 * i18n KEYS the steps resolve through `WizardField`'s `error` prop via `t(...)`
 * — never zod's own English defaults, which would render unlocalized.
 */
const wizardFields = z.object({
  name: z.string().trim().min(1, 'autopilot.wizard.validation.nameRequired'),
  boards: z.array(z.string().min(1)).min(1, 'autopilot.wizard.validation.missingFields'),
  queries: z
    .array(z.string().trim().min(1, 'autopilot.wizard.validation.queryRequired'))
    .min(1, 'autopilot.wizard.validation.queryRequired')
    .max(MAX_SEARCH_QUERIES),
  locations: z
    .array(
      z
        .object({ location: z.string(), countryCode: z.string().optional() })
        // Legacy country-only targets load as `{ location: '', countryCode }`.
        .refine((l) => l.location.length > 0 || !!l.countryCode)
    )
    .max(MAX_SEARCH_LOCATIONS),
  workTypes: z.array(z.enum(WORK_TYPE_OPTIONS)),
  // Mirrors the backend's AutopilotTargetSchema.pages (int 1–10) and the
  // NumberField's own min/max, which blur-clamps into the same range. All three
  // checks share one message so the field reports a single, actionable rule.
  pages: z
    .number()
    .int('autopilot.wizard.validation.pagesRange')
    .min(1, 'autopilot.wizard.validation.pagesRange')
    .max(10, 'autopilot.wizard.validation.pagesRange'),
  dateFilter: z.string(),
  watchedCompaniesOnly: z.boolean(),
  minMatchScore: z.number().min(0).max(100),
  keywords: z.string(),
  excludeKeywords: z.string(),
  resumeText: z.string(),
  assistant: z.boolean(),
  assistantProvider: z.string().optional(),
  assistantModel: z.string().optional(),
  assistantBaseUrl: z.string().optional(),
  schedule: z.enum(['manual', 'hourly', 'daily', 'twice_daily']),
  scheduleHour: z.number().int().min(0).max(23),
  scheduleMinute: z.number().int().min(0).max(59),
});

// Blocks "Next" above the pair cap. The step shows the reason live (SearchPairsNote),
// so this message is never rendered and only needs to be a real key.
export const autopilotWizardSchema = wizardFields.refine(
  (v) => searchPairCount(v.queries, v.locations) <= MAX_SEARCH_PAIRS,
  { path: ['locations'], message: 'common.searchCapExceeded' }
);

// Compile-time guard: the inferred schema type must stay in lockstep with the
// hand-written WizardState the store + helpers use. If either drifts, this errors.
type _SchemaMatchesState =
  z.infer<typeof autopilotWizardSchema> extends WizardState
    ? WizardState extends z.infer<typeof autopilotWizardSchema>
      ? true
      : never
    : never;
const _assert: _SchemaMatchesState = true;
void _assert;
