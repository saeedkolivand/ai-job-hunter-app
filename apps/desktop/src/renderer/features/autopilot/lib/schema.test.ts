import { describe, expect, it } from 'vitest';

import { BOARD_IDS } from '@ajh/shared';

import type { WizardState } from '@/features/autopilot/types';

import { autopilotWizardSchema } from './schema';

/** A fully valid wizard form — the step-0 gate (name/boards/query) is satisfied. */
function makeForm(overrides: Partial<WizardState> = {}): WizardState {
  return {
    name: 'Backend roles',
    boards: ['linkedin'],
    queries: ['rust backend'],
    locations: [],
    workTypes: [],
    pages: 2,
    dateFilter: '',
    watchedCompaniesOnly: false,
    minMatchScore: 50,
    keywords: '',
    excludeKeywords: '',
    resumeText: '',
    assistant: false,
    schedule: 'daily',
    scheduleHour: 9,
    scheduleMinute: 0,
    ...overrides,
  };
}

/** First issue message (i18n key) for a given dotted field path, if any. */
function messageFor(form: WizardState, field: keyof WizardState): string | undefined {
  const result = autopilotWizardSchema.safeParse(form);
  if (result.success) return undefined;
  return result.error.issues.find((i) => i.path[0] === field)?.message;
}

describe('autopilotWizardSchema — step-0 gate', () => {
  it('accepts a fully valid form', () => {
    expect(autopilotWizardSchema.safeParse(makeForm()).success).toBe(true);
  });

  it('requires name — empty fails with the nameRequired key', () => {
    expect(messageFor(makeForm({ name: '' }), 'name')).toBe(
      'autopilot.wizard.validation.nameRequired'
    );
  });

  it('treats a whitespace-only name as empty (trimmed)', () => {
    expect(messageFor(makeForm({ name: '   ' }), 'name')).toBe(
      'autopilot.wizard.validation.nameRequired'
    );
  });

  it('requires query — empty fails with the queryRequired key', () => {
    expect(messageFor(makeForm({ queries: [] }), 'queries')).toBe(
      'autopilot.wizard.validation.queryRequired'
    );
  });

  it('treats a whitespace-only query as empty (trimmed)', () => {
    expect(messageFor(makeForm({ queries: ['  '] }), 'queries')).toBe(
      'autopilot.wizard.validation.queryRequired'
    );
  });

  it('requires at least one board in boards', () => {
    expect(autopilotWizardSchema.safeParse(makeForm({ boards: [] })).success).toBe(false);
  });

  it('accepts a full-catalog-sized board selection (no upper bound)', () => {
    expect(BOARD_IDS.length).toBeGreaterThan(0);
    expect(autopilotWizardSchema.safeParse(makeForm({ boards: [...BOARD_IDS] })).success).toBe(
      true
    );
  });

  it('rejects a boards array containing an empty string (per-item min(1))', () => {
    expect(autopilotWizardSchema.safeParse(makeForm({ boards: [''] })).success).toBe(false);
  });

  it('rejects out-of-range numeric controls (pages outside 1–10, score > 100)', () => {
    // pages mirrors the backend AutopilotTargetSchema range, so 11 (and 0) must
    // fail here rather than reaching the IPC boundary.
    expect(autopilotWizardSchema.safeParse(makeForm({ pages: 11 })).success).toBe(false);
    expect(autopilotWizardSchema.safeParse(makeForm({ pages: 0 })).success).toBe(false);
    expect(autopilotWizardSchema.safeParse(makeForm({ minMatchScore: 101 })).success).toBe(false);
  });

  it('rejects a non-integer page count', () => {
    // NumberField clamps its range on blur but does not round, so this is the
    // one way a user can hand the wizard an invalid `pages`. StepTarget rounds
    // on blur and CreationWizard gates `pages` on step 0 because of it.
    expect(autopilotWizardSchema.safeParse(makeForm({ pages: 2.5 })).success).toBe(false);
  });

  it('reports every pages failure as the same i18n KEY, not a zod English default', () => {
    // StepTarget renders this straight through t(...) into WizardField's error
    // slot; a raw zod message would ship untranslated copy to the user.
    const key = 'autopilot.wizard.validation.pagesRange';
    expect(messageFor(makeForm({ pages: 2.5 }), 'pages')).toBe(key);
    expect(messageFor(makeForm({ pages: 0 }), 'pages')).toBe(key);
    expect(messageFor(makeForm({ pages: 11 }), 'pages')).toBe(key);
  });

  it('accepts the full 1–10 page range', () => {
    expect(autopilotWizardSchema.safeParse(makeForm({ pages: 1 })).success).toBe(true);
    expect(autopilotWizardSchema.safeParse(makeForm({ pages: 10 })).success).toBe(true);
  });

  it('accepts an empty workTypes array (the "any" sentinel)', () => {
    expect(autopilotWizardSchema.safeParse(makeForm({ workTypes: [] })).success).toBe(true);
  });

  it('accepts a full workTypes selection', () => {
    expect(
      autopilotWizardSchema.safeParse(makeForm({ workTypes: ['remote', 'hybrid', 'on-site'] }))
        .success
    ).toBe(true);
  });

  it('rejects a workTypes entry outside the enum', () => {
    expect(
      autopilotWizardSchema.safeParse(
        makeForm({ workTypes: ['bogus'] as unknown as WizardState['workTypes'] })
      ).success
    ).toBe(false);
  });
});

describe('autopilotWizardSchema — multi-search caps', () => {
  const titles = (n: number) => Array.from({ length: n }, (_, i) => `Title ${i}`);
  const places = (n: number) => Array.from({ length: n }, (_, i) => ({ location: `City ${i}` }));

  it('accepts exactly the pair cap (4 titles x 3 places = 12)', () => {
    expect(
      autopilotWizardSchema.safeParse(makeForm({ queries: titles(4), locations: places(3) }))
        .success
    ).toBe(true);
  });

  it('rejects above the pair cap (5 x 3 = 15), reported on locations', () => {
    expect(messageFor(makeForm({ queries: titles(5), locations: places(3) }), 'locations')).toBe(
      'common.searchCapExceeded'
    );
  });

  it('counts no location as one search, so 5 titles alone pass', () => {
    expect(
      autopilotWizardSchema.safeParse(makeForm({ queries: titles(5), locations: [] })).success
    ).toBe(true);
  });

  it('rejects more than 5 titles and more than 5 places', () => {
    expect(autopilotWizardSchema.safeParse(makeForm({ queries: titles(6) })).success).toBe(false);
    expect(
      autopilotWizardSchema.safeParse(makeForm({ queries: titles(1), locations: places(6) }))
        .success
    ).toBe(false);
  });
});

describe('autopilotWizardSchema — legacy country-only target', () => {
  it('accepts { location: "", countryCode } but not an entirely empty place', () => {
    const ok = makeForm({ locations: [{ location: '', countryCode: 'de' }] });
    expect(autopilotWizardSchema.safeParse(ok).success).toBe(true);
    const bad = makeForm({ locations: [{ location: '' }] });
    expect(autopilotWizardSchema.safeParse(bad).success).toBe(false);
  });
});
