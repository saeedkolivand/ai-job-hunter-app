import { describe, expect, it, vi } from 'vitest';

import { nextStep } from './next-step';

const NOW = new Date(2026, 5, 15, 14, 30).getTime();
const DAY = 24 * 60 * 60 * 1000;
const TODAY = new Date(2026, 5, 15).getTime();

describe('nextStep', () => {
  it('saved without a generation → tailor', () => {
    expect(nextStep({ status: 'saved' }, false, NOW)).toEqual({ kind: 'tailor', overdue: false });
  });

  it('saved with a generation → markApplied', () => {
    expect(nextStep({ status: 'saved' }, true, NOW).kind).toBe('markApplied');
  });

  it('applied with no follow-up date → setFollowUp', () => {
    expect(nextStep({ status: 'applied' }, true, NOW).kind).toBe('setFollowUp');
  });

  it('applied with an overdue follow-up → followUp (overdue)', () => {
    expect(nextStep({ status: 'applied', nextActionAt: TODAY - DAY }, true, NOW)).toEqual({
      kind: 'followUp',
      overdue: true,
    });
  });

  it('applied with a follow-up due today → followUp (not overdue)', () => {
    expect(nextStep({ status: 'applied', nextActionAt: TODAY }, true, NOW)).toEqual({
      kind: 'followUp',
      overdue: false,
    });
  });

  it('applied with a future follow-up → none', () => {
    expect(nextStep({ status: 'applied', nextActionAt: TODAY + DAY }, true, NOW).kind).toBe('none');
  });

  it.each(['screening', 'interviewing'] as const)('%s → prepare', (status) => {
    expect(nextStep({ status }, true, NOW).kind).toBe('prepare');
  });

  it.each(['offer', 'accepted', 'rejected', 'ghosted', 'withdrawn'] as const)(
    '%s → none, even with an overdue follow-up',
    (status) => {
      expect(nextStep({ status, nextActionAt: TODAY - DAY }, true, NOW).kind).toBe('none');
    }
  );
});

describe('nextStep across a DST change', () => {
  it('a 23-hour day does not pull a follow-up due tomorrow into today', () => {
    vi.stubEnv('TZ', 'America/New_York'); // 2026-03-08 is 23h long there
    try {
      const now = new Date(2026, 2, 8, 12).getTime();
      const tomorrowMidnight = new Date(2026, 2, 9).getTime();
      expect(nextStep({ status: 'applied', nextActionAt: tomorrowMidnight }, true, now).kind).toBe(
        'none'
      );
      expect(
        nextStep({ status: 'applied', nextActionAt: tomorrowMidnight - 1 }, true, now).kind
      ).toBe('followUp');
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
