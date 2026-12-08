import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { AchievementFact } from '@ajh/shared/ipc';

import { AchievementFactsSection } from './index';

vi.mock('@ajh/translations', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const fact = (over: Partial<AchievementFact>): AchievementFact => ({
  id: 'f1',
  company: 'Acme',
  title: 'Engineer',
  text: 'Cut costs 30%',
  createdAt: 1,
  updatedAt: 1,
  ...over,
});

let facts: AchievementFact[] = [];
const saveAsync = vi.fn();
const removeMutate = vi.fn();
vi.mock('@/services/use-achievement-facts', () => ({
  useAchievementFacts: () => ({ data: facts }),
  useSaveAchievementFact: () => ({ mutateAsync: saveAsync, isPending: false, isError: false }),
  useRemoveAchievementFact: () => ({ mutate: removeMutate }),
}));

beforeEach(() => {
  facts = [];
  saveAsync.mockReset().mockResolvedValue({});
  removeMutate.mockReset();
});

describe('AchievementFactsSection', () => {
  it('shows the empty state when there are no facts', () => {
    render(<AchievementFactsSection />);
    expect(screen.getByText('resumes.facts.empty')).toBeInTheDocument();
    expect(screen.getByText('resumes.facts.emptyDesc')).toBeInTheDocument();
  });

  it('groups facts by company and title', () => {
    facts = [
      fact({}),
      fact({ id: 'f2', text: 'Hired 5' }),
      fact({ id: 'f3', company: 'Beta', title: '' }),
    ];
    render(<AchievementFactsSection />);
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Acme — Engineer',
      'Beta',
    ]);
    expect(screen.getByText('Hired 5')).toBeInTheDocument();
  });

  it('adds a fact and blocks an empty one', async () => {
    const user = userEvent.setup();
    render(<AchievementFactsSection />);
    await user.click(screen.getByRole('button', { name: 'resumes.facts.add' }));
    await user.click(screen.getByRole('button', { name: 'resumes.facts.save' }));
    expect(saveAsync).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('resumes.facts.required');
    await user.type(screen.getByLabelText('resumes.facts.company'), 'Acme');
    await user.type(screen.getByLabelText('resumes.facts.text'), 'Shipped v2');
    await user.click(screen.getByRole('button', { name: 'resumes.facts.save' }));
    await waitFor(() =>
      expect(saveAsync).toHaveBeenCalledWith({
        id: undefined,
        company: 'Acme',
        title: '',
        text: 'Shipped v2',
      })
    );
  });

  it('edits a fact in place, keeping its id', async () => {
    facts = [fact({})];
    const user = userEvent.setup();
    render(<AchievementFactsSection />);
    await user.click(screen.getByRole('button', { name: 'resumes.facts.edit' }));
    const text = screen.getByLabelText('resumes.facts.text');
    await user.clear(text);
    await user.type(text, 'Cut costs 40%');
    await user.click(screen.getByRole('button', { name: 'resumes.facts.save' }));
    await waitFor(() =>
      expect(saveAsync).toHaveBeenCalledWith({
        id: 'f1',
        company: 'Acme',
        title: 'Engineer',
        text: 'Cut costs 40%',
      })
    );
  });

  it('deletes only after the confirm modal', async () => {
    facts = [fact({})];
    const user = userEvent.setup();
    render(<AchievementFactsSection />);
    await user.click(screen.getByRole('button', { name: 'resumes.facts.delete' }));
    expect(removeMutate).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'resumes.facts.delete' }));
    expect(removeMutate).toHaveBeenCalledWith('f1');
  });
});
