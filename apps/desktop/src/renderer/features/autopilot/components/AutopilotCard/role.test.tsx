/**
 * AutopilotCard — base-résumé role chip + role filter on the found-jobs list.
 *
 * Shared mocks + fixtures live in ./test-render.
 */

import { describe, expect, it } from 'vitest';
import { act, screen } from '@testing-library/react';

import { expandCard, makeAutopilot, makeJob, renderCard, state } from './test-render';

const doc = (id: string, title: string) => ({
  _id: id,
  title,
  isBase: true,
  isDefault: false,
  createdAt: 1,
});
const jobs = () => [
  {
    ...makeJob('https://example.com/a', 80),
    title: 'Job A',
    baseResumeId: 'r1',
    baseResumeTitle: 'Fullstack',
  },
  {
    ...makeJob('https://example.com/b', 60),
    title: 'Job B',
    baseResumeId: 'r2',
    baseResumeTitle: 'Data',
  },
];

describe('AutopilotCard — role chip', () => {
  it('names the best-fit base résumé and score when several base résumés exist', async () => {
    state.docs = [doc('r1', 'Fullstack'), doc('r2', 'Data')];
    renderCard(makeAutopilot(jobs()));
    await expandCard();
    expect(screen.getAllByText('jobs.roleChip')).toHaveLength(2);
    expect(screen.getAllByTestId('chip')).toHaveLength(2);
  });

  it('shows no chip with a single base résumé', async () => {
    state.docs = [doc('r1', 'Fullstack')];
    renderCard(makeAutopilot(jobs()));
    await expandCard();
    expect(screen.queryAllByTestId('chip')).toHaveLength(0);
  });

  it('shows no chip for a job that recorded no base résumé', async () => {
    state.docs = [doc('r1', 'Fullstack'), doc('r2', 'Data')];
    renderCard(makeAutopilot([makeJob('https://example.com/old', 70)]));
    await expandCard();
    expect(screen.queryAllByTestId('chip')).toHaveLength(0);
  });
});

describe('AutopilotCard — role filter', () => {
  it('hides rows whose base résumé is deselected and restores them on re-select', async () => {
    state.docs = [doc('r1', 'Fullstack'), doc('r2', 'Data')];
    renderCard(makeAutopilot(jobs()));
    await expandCard();
    expect(screen.getAllByText(/^Job [AB]$/)).toHaveLength(2);

    await act(async () => screen.getByRole('button', { name: 'Data' }).click());
    expect(screen.getByText('Job A')).toBeInTheDocument();
    expect(screen.queryByText('Job B')).not.toBeInTheDocument();

    await act(async () => screen.getByRole('button', { name: 'Data' }).click());
    expect(screen.getAllByText(/^Job [AB]$/)).toHaveLength(2);
  });

  it('is hidden with fewer than two base résumés', async () => {
    state.docs = [doc('r1', 'Fullstack')];
    renderCard(makeAutopilot(jobs()));
    await expandCard();
    expect(screen.queryByRole('group', { name: 'autopilot.roleFilter.label' })).toBeNull();
    expect(screen.getAllByText(/^Job [AB]$/)).toHaveLength(2);
  });
});
