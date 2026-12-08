import { describe, expect, it } from 'vitest';

import { AchievementFactSaveSchema } from './index';

describe('AchievementFactSaveSchema', () => {
  it('trims and accepts the cap-sized values, with or without an id', () => {
    const r = AchievementFactSaveSchema.parse({
      company: ` ${'c'.repeat(120)} `,
      title: 't'.repeat(120),
      text: 'x'.repeat(300),
    });
    expect(r.company).toHaveLength(120);
    expect(
      AchievementFactSaveSchema.safeParse({ id: 'f1', company: 'EY', title: '', text: 'x' }).success
    ).toBe(true);
  });

  it.each([
    { company: '', title: '', text: 'x' },
    { company: 'A', title: '', text: 'x' },
    { company: 'Ab', title: '', text: '   ' },
    { company: 'c'.repeat(121), title: '', text: 'x' },
    { company: 'Ab', title: 't'.repeat(121), text: 'x' },
    { company: 'Ab', title: '', text: 'x'.repeat(301) },
  ])('rejects %j', (input) => {
    expect(AchievementFactSaveSchema.safeParse(input).success).toBe(false);
  });
});
