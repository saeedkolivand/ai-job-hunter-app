import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';

import type { InsightsOutcomesReport, InsightsSkillGaps } from '@ajh/shared';

import { report, rowOf } from './fixtures';
import { InsightsPage } from './index';

let mockState: { data?: InsightsOutcomesReport } = {};

vi.mock('@/services', () => ({
  useInsightsOutcomes: () => ({ ...mockState, refetch: vi.fn() }),
}));

describe('skill gaps', () => {
  beforeEach(() => {
    mockState = {};
  });

  const gapsSection = () => screen.getByRole('region', { name: 'Skill gaps' });
  const withGaps = (skillGaps: InsightsSkillGaps) => {
    mockState = { data: report({ skillGaps }) };
    render(<InsightsPage />);
  };

  it('names the top keywords, and lists every one with its ad count behind a toggle', () => {
    withGaps({
      sample: 8,
      resumeMissing: false,
      enoughData: true,
      gaps: [
        { keyword: 'kubernetes', count: 6 },
        { keyword: 'terraform', count: 2 },
      ],
    });
    const section = gapsSection();
    expect(within(section).getByText(/not proof of why you were rejected/i)).toBeInTheDocument();
    expect(
      within(section).getByText('Top missing keywords: kubernetes, terraform.')
    ).toBeInTheDocument();
    expect(within(section).queryByRole('listitem')).not.toBeInTheDocument();
    fireEvent.click(within(section).getByRole('button', { name: 'See all 2 skills' }));
    const kubernetes = rowOf(section, 'kubernetes');
    expect(
      within(kubernetes).getByText('appears in 6 of 8 rejected or ghosted ads')
    ).toBeInTheDocument();
    expect(
      within(rowOf(section, 'terraform')).getByText('appears in 2 of 8 rejected or ghosted ads')
    ).toBeInTheDocument();
  });

  it('says there is not enough data below the minimum sample', () => {
    withGaps({ sample: 3, resumeMissing: false, enoughData: false, gaps: [] });
    const section = gapsSection();
    expect(within(section).getByText(/Not enough data yet/)).toBeInTheDocument();
    expect(within(section).queryByRole('listitem')).not.toBeInTheDocument();
  });

  it('says no keyword recurs when there is enough data but no pattern', () => {
    withGaps({ sample: 9, resumeMissing: false, enoughData: true, gaps: [] });
    const section = gapsSection();
    expect(
      within(section).getByText('No missing keyword recurs across these ads.')
    ).toBeInTheDocument();
    expect(within(section).queryByText(/Not enough data yet/)).not.toBeInTheDocument();
  });

  it('asks for a default résumé when there is none', () => {
    withGaps({ sample: 0, resumeMissing: true, enoughData: false, gaps: [] });
    const section = gapsSection();
    expect(within(section).getByText(/Set a default résumé/)).toBeInTheDocument();
    expect(within(section).queryByText(/Not enough data yet/)).not.toBeInTheDocument();
  });
});
