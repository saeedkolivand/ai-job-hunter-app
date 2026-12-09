import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { AchievementFact } from '@ajh/shared/ipc';

import { AchievementFactsSection } from './index';

vi.mock('@ajh/translations', () => ({
  useTranslation: () => ({
    t: (key: string, o?: { text?: string }) => (o?.text ? `${key}:${o.text}` : key),
  }),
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

const filledAlert = () => screen.getAllByRole('alert').find((a) => a.textContent) as HTMLElement;

let facts: AchievementFact[] = [];
const saveAsync = vi.fn();
const removeMutate = vi.fn();
let removeFails = false;
let saving = false;
vi.mock('@/services/use-achievement-facts', () => ({
  useAchievementFacts: () => ({ data: facts }),
  useSaveAchievementFact: () => ({ mutateAsync: saveAsync, isPending: saving, isError: false }),
  useRemoveAchievementFact: () => ({
    mutate: (id: string, opts?: { onError?: () => void }) => {
      removeMutate(id);
      if (removeFails) opts?.onError?.();
    },
  }),
}));

beforeEach(() => {
  facts = [];
  saveAsync.mockReset().mockResolvedValue({});
  removeMutate.mockReset();
  removeFails = false;
  saving = false;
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
    expect(filledAlert()).toHaveTextContent('resumes.facts.companyInvalid');
    expect(screen.getByLabelText('resumes.facts.company')).toBeInvalid();
    await user.type(screen.getByLabelText('resumes.facts.company'), 'A');
    await user.click(screen.getByRole('button', { name: 'resumes.facts.save' }));
    expect(saveAsync).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText('resumes.facts.company'), 'cme');
    await user.click(screen.getByRole('button', { name: 'resumes.facts.save' }));
    expect(filledAlert()).toHaveTextContent('resumes.facts.required');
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
    await user.click(screen.getByRole('button', { name: 'resumes.facts.editFact:Cut costs 30%' }));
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
    await user.click(
      screen.getByRole('button', { name: 'resumes.facts.deleteFact:Cut costs 30%' })
    );
    expect(removeMutate).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'resumes.facts.delete' }));
    expect(removeMutate).toHaveBeenCalledWith('f1');
  });

  it('keeps a failed-save error local: flagged invalid, gone after cancel', async () => {
    saveAsync.mockImplementation(() => Promise.reject(new Error('x')));
    facts = [fact({})];
    const user = userEvent.setup();
    render(<AchievementFactsSection />);
    await user.click(screen.getByRole('button', { name: 'resumes.facts.editFact:Cut costs 30%' }));
    await user.click(screen.getByRole('button', { name: 'resumes.facts.save' }));
    expect(await screen.findByText('resumes.facts.saveFailed')).toBeInTheDocument();
    expect(screen.getByLabelText('resumes.facts.text')).toBeInvalid();
    await user.click(screen.getByRole('button', { name: 'resumes.facts.cancel' }));
    await user.click(screen.getByRole('button', { name: 'resumes.facts.add' }));
    expect(screen.queryByText('resumes.facts.saveFailed')).toBeNull();
  });

  it('moves focus to the heading after a save', async () => {
    const user = userEvent.setup();
    render(<AchievementFactsSection />);
    await user.click(screen.getByRole('button', { name: 'resumes.facts.add' }));
    await user.type(screen.getByLabelText('resumes.facts.company'), 'Acme');
    await user.type(screen.getByLabelText('resumes.facts.text'), 'Shipped v2');
    await user.click(screen.getByRole('button', { name: 'resumes.facts.save' }));
    await waitFor(() => expect(screen.getByRole('heading', { level: 2 })).toHaveFocus());
  });

  it('blocks switching editors while a save is in flight', async () => {
    facts = [fact({}), fact({ id: 'f2', text: 'Hired 5' })];
    const user = userEvent.setup();
    const { rerender } = render(<AchievementFactsSection />);
    await user.click(screen.getByRole('button', { name: 'resumes.facts.editFact:Cut costs 30%' }));
    saving = true;
    rerender(<AchievementFactsSection />);
    expect(screen.getByRole('button', { name: 'resumes.facts.editFact:Hired 5' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'resumes.facts.add' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'resumes.facts.cancel' })).toBeDisabled();
  });

  it('clears a field error as soon as the user edits', async () => {
    const user = userEvent.setup();
    render(<AchievementFactsSection />);
    await user.click(screen.getByRole('button', { name: 'resumes.facts.add' }));
    await user.click(screen.getByRole('button', { name: 'resumes.facts.save' }));
    expect(filledAlert()).toHaveTextContent('resumes.facts.companyInvalid');
    await user.type(screen.getByLabelText('resumes.facts.company'), 'A');
    expect(screen.getByLabelText('resumes.facts.company')).toBeValid();
  });

  it('labels the confirm modal controls with translated text', async () => {
    facts = [fact({})];
    const user = userEvent.setup();
    render(<AchievementFactsSection />);
    await user.click(
      screen.getByRole('button', { name: 'resumes.facts.deleteFact:Cut costs 30%' })
    );
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByRole('button', { name: 'resumes.facts.cancel' })
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'common.close' })).toBeInTheDocument();
  });

  it('shows a translated error when a delete fails', async () => {
    facts = [fact({})];
    removeFails = true;
    const user = userEvent.setup();
    render(<AchievementFactsSection />);
    await user.click(
      screen.getByRole('button', { name: 'resumes.facts.deleteFact:Cut costs 30%' })
    );
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'resumes.facts.delete' }));
    expect(await screen.findByText('resumes.facts.deleteFailed')).toBeInTheDocument();
  });
});
