import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { usePreferencesStore } from '@/store/preferences-store';

import { TrimPanel } from './index';

const suggestions = {
  maxPages: 2,
  lines: [
    { text: 'Organised the team offsite', hits: [], score: 0 },
    { text: 'Shipped Docker containers', hits: ['docker'], score: 1 },
  ],
};

const useTrimSuggestions = vi.fn();
vi.mock('@/services/use-match', () => ({
  useTrimSuggestions: (...args: unknown[]) => useTrimSuggestions(...args),
}));

vi.mock('@ajh/translations', () => ({
  useTranslation: () => ({
    t: (key: string, o?: { maxPages?: number }) => `${key}:${o?.maxPages ?? ''}`,
  }),
}));

beforeEach(() => {
  localStorage.clear();
  usePreferencesStore.getState().resetPreferences();
});

describe('TrimPanel', () => {
  it('stays hidden while the document is within the market length', () => {
    useTrimSuggestions.mockReturnValue({ data: suggestions });
    const { container } = render(
      <TrimPanel resumeText="body" jobText="docker role" pages={2} locale="us" />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('surfaces the weakest lines once the document runs over', () => {
    useTrimSuggestions.mockReturnValue({ data: suggestions });
    render(<TrimPanel resumeText="body" jobText="docker role" pages={3} locale="us" />);

    expect(screen.getByText('Organised the team offsite')).toBeInTheDocument();
    // Keyword hits are shown so the user can see WHY a line ranks where it does.
    expect(screen.getByText('docker')).toBeInTheDocument();
  });

  it('respects a market that tolerates a longer document', () => {
    // 3 pages is over the US target but exactly at DACH's — nothing to advise.
    useTrimSuggestions.mockReturnValue({ data: { ...suggestions, maxPages: 3 } });
    const { container } = render(
      <TrimPanel resumeText="body" jobText="docker role" pages={3} locale="de" />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('does not query until the document could possibly be over-long', () => {
    useTrimSuggestions.mockReturnValue({ data: undefined });
    render(<TrimPanel resumeText="body" jobText="docker role" pages={2} locale="us" />);
    // 4th arg is `enabled` — a 2-page résumé is under every market's target.
    expect(useTrimSuggestions).toHaveBeenLastCalledWith('body', 'docker role', 'us', false);

    render(<TrimPanel resumeText="body" jobText="docker role" pages={3} locale="us" />);
    expect(useTrimSuggestions).toHaveBeenLastCalledWith('body', 'docker role', 'us', true);
  });

  it('measures against the page target instead of the market default', () => {
    useTrimSuggestions.mockReturnValue({ data: suggestions }); // market: 2
    usePreferencesStore.getState().setPageTarget(1);
    render(<TrimPanel resumeText="body" jobText="docker role" pages={2} locale="us" />);
    // 2 pages is fine for the market but over the user's 1-page target.
    expect(screen.getByText('aiGenerate.trim.summary:1')).toBeInTheDocument();
    expect(useTrimSuggestions).toHaveBeenLastCalledWith('body', 'docker role', 'us', true);
  });

  it('a 2-page target stays hidden at 2 pages even if the market allows less', () => {
    useTrimSuggestions.mockReturnValue({ data: { ...suggestions, maxPages: 1 } });
    usePreferencesStore.getState().setPageTarget(2);
    const { container } = render(
      <TrimPanel resumeText="body" jobText="docker role" pages={2} locale="us" />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('shrinks the remembered body size one 0.5pt step, then disables at the floor', async () => {
    const user = userEvent.setup();
    useTrimSuggestions.mockReturnValue({ data: suggestions });
    usePreferencesStore.getState().setDocumentBodyPt(10);
    render(<TrimPanel resumeText="body" jobText="docker role" pages={3} locale="us" />);
    const btn = screen.getByRole('button', { name: /aiGenerate\.trim\.shrink/ });

    await user.click(btn);
    expect(usePreferencesStore.getState().documentBodyPt).toBe(9.5);
    expect(btn).toBeDisabled();
    await user.click(btn);
    expect(usePreferencesStore.getState().documentBodyPt).toBe(9.5);
  });

  it('starts a shrink from the 10pt template default when no size is remembered', async () => {
    const user = userEvent.setup();
    useTrimSuggestions.mockReturnValue({ data: suggestions });
    render(<TrimPanel resumeText="body" jobText="docker role" pages={3} locale="us" />);
    await user.click(screen.getByRole('button', { name: /aiGenerate\.trim\.shrink/ }));
    expect(usePreferencesStore.getState().documentBodyPt).toBe(9.5);
  });

  it('starts a first shrink from the template body size, not a fixed 10pt', async () => {
    const user = userEvent.setup();
    useTrimSuggestions.mockReturnValue({ data: suggestions });
    render(
      <TrimPanel
        resumeText="body"
        jobText="docker role"
        pages={3}
        locale="us"
        templateBodyPt={10.5}
      />
    );
    await user.click(screen.getByRole('button', { name: /aiGenerate\.trim\.shrink/ }));
    expect(usePreferencesStore.getState().documentBodyPt).toBe(10);
  });
});
