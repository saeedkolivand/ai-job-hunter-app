/**
 * GenerationOutput — the Match chip + Score panel, and the Score strip's own branches.
 * Mocks, props builder and helpers live in `harness.tsx` (see its header).
 *
 * The strip's loading/error/no-résumé branches are rendered directly: the chip only
 * appears for a measured score, so they are no longer reachable from the toolbar.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { MatchScore } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';

import {
  GenerationOutput,
  GenerationScoreStrip,
  makeProps,
  mockUseJobAdTextMatchScore,
  renderOutput,
  resetHarness,
  stub,
  togglePanel,
} from './harness';

beforeEach(resetHarness);

const baseScore = (overrides: Partial<MatchScore> = {}): MatchScore => ({
  resumeId: 'resume-1',
  jobId: 'job-1',
  ats: 72,
  semantic: 0,
  combined: 72,
  gaps: ['docker'],
  recommendations: [],
  scoreSource: 'keyword',
  ...overrides,
});
const setScore = (overrides: Partial<MatchScore> = {}) => {
  stub.score = { data: baseScore(overrides), isLoading: false };
};
const strip = () => screen.getByTestId(TEST_IDS.documents.scoreStrip);
const E = (key: string) => `autopilot.apply.jobAdView.score.${key}`;

describe('Score strip', () => {
  const renderStrip = (withResume = true) =>
    render(
      <GenerationScoreStrip resumeId={withResume ? 'resume-1' : undefined} jobDesc="Posting" />
    );

  it('renders a real percentage when the score is measured', () => {
    setScore({ ats: 72 });
    renderStrip();
    expect(screen.getByTestId(TEST_IDS.documents.scoreStripCoverage)).toHaveTextContent('72%');
  });

  it('renders the stated reason, never "0%", for the no-extractable-keywords placeholder', () => {
    setScore({ ats: 0, combined: 0, gaps: [] });
    renderStrip();
    expect(screen.getByTestId(TEST_IDS.documents.scoreStripCoverage)).toHaveTextContent(
      E('noKeywords')
    );
    expect(screen.queryByText('0%')).not.toBeInTheDocument();
  });

  it('shows the no-résumé reason (never a score) when no resumeId is threaded', () => {
    renderStrip(false);
    expect(strip()).toHaveTextContent('jobs.scoreNoResume');
    expect(screen.queryByTestId(TEST_IDS.documents.scoreStripCoverage)).not.toBeInTheDocument();
  });

  it('announces loading via a live region', () => {
    stub.score = { data: undefined, isLoading: true };
    renderStrip();
    expect(strip()).toHaveAttribute('role', 'status');
    expect(strip()).toHaveAttribute('aria-live', 'polite');
    expect(strip()).toHaveTextContent(E('loading'));
  });

  it('shows an alert with a working retry on a rejected request', async () => {
    const user = userEvent.setup();
    const refetch = vi.fn();
    stub.score = { data: undefined, isLoading: false, isError: true, refetch };
    renderStrip();
    expect(strip()).toHaveAttribute('role', 'alert');
    expect(strip()).toHaveTextContent(E('errorTitle'));
    await user.click(screen.getByRole('button', { name: /autopilot\.apply\.tryAgain/i }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('renders the same alert (never a fabricated score) for a resolved-but-malformed payload', () => {
    // A failure response (e.g. a résumé id that outlived its résumé) can resolve
    // typed as MatchScore while missing ats/combined/gaps/recommendations.
    stub.score = { data: { resumeId: 'resume-1', jobId: 'job-1' }, isLoading: false };
    renderStrip();
    expect(strip()).toHaveAttribute('role', 'alert');
    expect(strip()).toHaveTextContent(E('errorTitle'));
    expect(screen.queryByText('0%')).not.toBeInTheDocument();
    expect(screen.queryByText(/NaN%/)).not.toBeInTheDocument();
  });

  it('discloses CLI-agent egress while loading and on the error branch, never for a local provider', () => {
    stub.provider = 'claude-code';
    stub.score = { data: undefined, isLoading: true };
    const { rerender } = renderStrip();
    expect(strip()).toHaveTextContent(E('cliAgentEgress'));

    stub.score = { data: undefined, isLoading: false, isError: true, refetch: vi.fn() };
    rerender(<GenerationScoreStrip resumeId="resume-1" jobDesc="Posting" />);
    expect(strip()).toHaveTextContent(E('cliAgentEgress'));

    stub.provider = 'ollama';
    rerender(<GenerationScoreStrip resumeId="resume-1" jobDesc="Posting" />);
    expect(strip()).not.toHaveTextContent(E('cliAgentEgress'));
  });

  it('does NOT disclose egress on the no-résumé reason — nothing was ever sent', () => {
    stub.provider = 'claude-code';
    renderStrip(false);
    expect(strip()).not.toHaveTextContent(E('cliAgentEgress'));
  });
});

describe('Match chip + Score panel (toolbar wiring)', () => {
  beforeEach(() => {
    mockUseJobAdTextMatchScore.mockClear();
  });
  const chip = () => screen.queryByTestId(TEST_IDS.documents.matchChip);
  const renderResume = (overrides: Parameters<typeof renderOutput>[0] = {}) =>
    renderOutput({ activeOut: 'resume', resumeId: 'resume-1', ...overrides });

  it('shows the chip for a measured score; the panel is closed until it is toggled', async () => {
    const user = userEvent.setup();
    setScore();
    renderResume();

    expect(chip()).toHaveTextContent('autopilot.apply.toolbar.matchChip');
    expect(chip()).toHaveAttribute('aria-expanded', 'false');
    expect(chip()).not.toHaveAttribute('aria-controls');
    expect(screen.queryByTestId(TEST_IDS.documents.scoreStrip)).not.toBeInTheDocument();

    await user.click(chip() as HTMLElement);
    expect(chip()).toHaveAttribute('aria-expanded', 'true');
    expect(chip()?.getAttribute('aria-controls')).toBe('tailor-panel-score');
    expect(document.getElementById('tailor-panel-score')).toContainElement(strip());
    expect(screen.getByTestId(TEST_IDS.documents.scoreStripCoverage)).toHaveTextContent('72%');

    await user.click(chip() as HTMLElement);
    expect(chip()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId(TEST_IDS.documents.scoreStrip)).not.toBeInTheDocument();
  });

  it.each([
    ['no score yet', { data: undefined, isLoading: false }, 'matchNeutral'],
    ['loading', { data: undefined, isLoading: true }, 'matchLoading'],
    ['a rejected request', { data: undefined, isLoading: false, isError: true }, 'matchFailed'],
    ['no-extractable-keywords', { data: baseScore({ ats: 0, gaps: [] }) }, 'matchNeutral'],
    ['a malformed payload', { data: { resumeId: 'resume-1' } }, 'matchFailed'],
  ])('always shows the chip, labelled for %s', (_name, score, key) => {
    stub.score = score;
    renderResume();
    expect(chip()).toHaveTextContent(`autopilot.apply.toolbar.${key}`);
  });

  it('shows a neutral chip with no résumé id or no posting text (the panel explains why)', async () => {
    const user = userEvent.setup();
    renderResume({ resumeId: undefined });
    expect(chip()).toHaveTextContent('autopilot.apply.toolbar.matchNeutral');
    await user.click(chip() as HTMLElement);
    expect(strip()).toHaveTextContent('jobs.scoreNoResume');
  });

  it('error → failed chip → open the panel → Retry calls the retry', async () => {
    const user = userEvent.setup();
    const refetch = vi.fn();
    stub.score = { data: undefined, isLoading: false, isError: true, refetch };
    renderResume();
    expect(chip()).toHaveTextContent('autopilot.apply.toolbar.matchFailed');
    await user.click(chip() as HTMLElement);
    await user.click(screen.getByRole('button', { name: /autopilot\.apply\.tryAgain/i }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('an open panel keeps its toggle when the request errors or the key changes', async () => {
    const user = userEvent.setup();
    setScore();
    const { rerender } = renderResume();
    await user.click(chip() as HTMLElement);

    stub.score = { data: undefined, isLoading: false, isError: true, refetch: vi.fn() };
    rerender(<GenerationOutput {...makeProps({ activeOut: 'resume', resumeId: 'resume-2' })} />);
    expect(chip()).toHaveAttribute('aria-expanded', 'true');
    expect(chip()).toHaveTextContent('autopilot.apply.toolbar.matchFailed');
    await user.click(chip() as HTMLElement);
    expect(screen.queryByTestId(TEST_IDS.documents.scoreStrip)).not.toBeInTheDocument();
  });
  it('has no chip on the cover-letter tab — a cover letter is not scored against keyword coverage', () => {
    setScore();
    renderResume({ target: 'both', activeOut: 'cover' });
    expect(chip()).toBeNull();
  });

  it('the Score panel stays independent of the Job ad panel', async () => {
    const user = userEvent.setup();
    setScore();
    renderResume();
    await user.click(chip() as HTMLElement);
    await togglePanel(user, 'autopilot.apply.tabs.jobAd');
    expect(strip()).toBeInTheDocument();
  });

  it('passes the snapshotted jobDesc (not a live-editable value) as the query text argument', () => {
    setScore();
    renderResume({ jobDesc: 'Snapshot-worthy posting text' });
    const enabledCall = mockUseJobAdTextMatchScore.mock.calls.find((call) => call[2] === true);
    expect(enabledCall?.[0]).toBe('resume-1');
    expect(enabledCall?.[1]).toBe('Snapshot-worthy posting text');
  });

  // The CLI-agent egress disclosure used to ride on the always-visible strip; the
  // strip is now collapsed while the same request is already out, so the toolbar
  // area carries it until the panel (which has its own copy) is open.
  it('discloses CLI-agent egress beside the closed chip, never for a local provider', () => {
    stub.provider = 'claude-code';
    setScore();
    const { rerender } = renderResume();
    expect(screen.getByText(E('cliAgentEgress'))).toBeInTheDocument();

    stub.provider = 'ollama';
    rerender(<GenerationOutput {...makeProps({ activeOut: 'resume', resumeId: 'resume-1' })} />);
    expect(screen.queryByText(E('cliAgentEgress'))).not.toBeInTheDocument();
  });

  it('does NOT disclose egress when no request goes out (no résumé id)', () => {
    stub.provider = 'claude-code';
    renderResume({ resumeId: undefined });
    expect(screen.queryByText(E('cliAgentEgress'))).not.toBeInTheDocument();
  });

  // The snapshot must survive the cover/résumé switch: owned by GenerationOutput
  // (stays mounted), never by the strip — a snapshot re-initialised on remount
  // would silently score the EDITED posting text, through a path that can route
  // via translation.
  it('a switch away and back still scores the ORIGINAL snapshot, not a jobDesc edited while away', () => {
    setScore();
    const props = makeProps({
      target: 'both',
      activeOut: 'resume',
      resumeId: 'resume-1',
      jobDesc: 'Original posting text',
    });
    const { rerender } = render(<GenerationOutput {...props} />);

    rerender(<GenerationOutput {...props} activeOut="cover" jobDesc="Edited posting text" />);
    rerender(<GenerationOutput {...props} activeOut="resume" jobDesc="Edited posting text" />);

    const enabledCalls = mockUseJobAdTextMatchScore.mock.calls.filter((call) => call[2] === true);
    expect(enabledCalls[enabledCalls.length - 1]?.[1]).toBe('Original posting text');
  });
});
