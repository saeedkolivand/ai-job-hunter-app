import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { MissingMetric } from '@ajh/shared/ipc';

import type { QualityReport } from '@/lib/generate';

import { MissingMetricsCard } from './index';

vi.mock('@ajh/translations', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const mutateAsync = vi.fn();
let failSave = false;
vi.mock('@/services/use-achievement-facts', () => ({
  useSaveAchievementFact: () => ({
    mutateAsync: (req: unknown) =>
      failSave ? Promise.reject(new Error('x')) : (mutateAsync(req) as Promise<unknown>),
    isPending: false,
  }),
}));

const reportWith = (items: MissingMetric[]) =>
  ({
    schemaVersion: 2,
    pipeline: 'fast',
    generatedAt: 1,
    resume: { report: { missingMetrics: items }, sourceTextHash: 0 },
  }) as unknown as QualityReport;

const item: MissingMetric = {
  company: 'Acme',
  title: 'Engineer',
  roleLine: 'Engineer, Acme',
  bullet: 'Led the migration to a new platform',
};

beforeEach(() => {
  failSave = false;
  mutateAsync.mockReset().mockResolvedValue({});
});

describe('MissingMetricsCard', () => {
  it('renders nothing for an empty list', () => {
    const { container } = render(<MissingMetricsCard report={reportWith([])} docKind="resume" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('hides the card on the cover tab', () => {
    render(<MissingMetricsCard report={reportWith([item])} docKind="coverLetter" />);
    expect(screen.queryByRole('region')).toBeNull();
    expect(screen.getByLabelText('aiGenerate.missingMetrics.question')).not.toBeVisible();
  });

  it('keeps a typed answer across résumé → cover → résumé', async () => {
    const user = userEvent.setup();
    const report = reportWith([item]);
    const { rerender } = render(<MissingMetricsCard report={report} docKind="resume" />);
    await user.type(screen.getByLabelText('aiGenerate.missingMetrics.question'), 'Cut costs');
    rerender(<MissingMetricsCard report={report} docKind="coverLetter" />);
    rerender(<MissingMetricsCard report={report} docKind="resume" />);
    expect(screen.getByLabelText('aiGenerate.missingMetrics.question')).toHaveValue('Cut costs');
  });

  it('resets answers when a new report arrives', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <MissingMetricsCard report={reportWith([item])} docKind="resume" />
    );
    await user.type(screen.getByLabelText('aiGenerate.missingMetrics.question'), 'Cut costs');
    rerender(
      <MissingMetricsCard report={{ ...reportWith([item]), generatedAt: 2 }} docKind="resume" />
    );
    expect(screen.getByLabelText('aiGenerate.missingMetrics.question')).toHaveValue('');
  });

  it('saves on Enter and clears the error when the user edits', async () => {
    const user = userEvent.setup();
    render(<MissingMetricsCard report={reportWith([item])} docKind="resume" />);
    const q = screen.getByLabelText('aiGenerate.missingMetrics.question');
    await user.type(q, '{Enter}');
    expect(screen.getAllByRole('alert')[0]).toHaveTextContent('aiGenerate.missingMetrics.required');
    await user.type(q, '40%');
    expect(q).toBeValid();
    await user.type(q, '{Enter}');
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
  });

  it('saves company, title and text, then shows the saved state and regenerate hint', async () => {
    const user = userEvent.setup();
    render(<MissingMetricsCard report={reportWith([item])} docKind="resume" />);
    expect(screen.getByText(item.bullet)).toBeInTheDocument();
    await user.type(screen.getByLabelText('aiGenerate.missingMetrics.question'), 'Cut costs 30%');
    await user.click(screen.getByRole('button', { name: 'aiGenerate.missingMetrics.save' }));
    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith({
        company: 'Acme',
        title: 'Engineer',
        text: 'Cut costs 30%',
      })
    );
    expect(await screen.findByText('aiGenerate.missingMetrics.saved')).toBeInTheDocument();
    expect(screen.getByText('aiGenerate.missingMetrics.regenerateHint')).toBeInTheDocument();
  });

  it('blocks an empty text', async () => {
    const user = userEvent.setup();
    render(<MissingMetricsCard report={reportWith([item])} docKind="resume" />);
    await user.click(screen.getByRole('button', { name: 'aiGenerate.missingMetrics.save' }));
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(screen.getAllByRole('alert')[0]).toHaveTextContent('aiGenerate.missingMetrics.required');
  });

  it('rejects a one-character company with its own message', async () => {
    const user = userEvent.setup();
    render(
      <MissingMetricsCard report={reportWith([{ ...item, company: 'A' }])} docKind="resume" />
    );
    await user.type(screen.getByLabelText('aiGenerate.missingMetrics.question'), '40%');
    await user.click(screen.getByRole('button', { name: 'aiGenerate.missingMetrics.save' }));
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(
      screen.getAllByRole('alert').find((a) => a.textContent) as HTMLElement
    ).toHaveTextContent('aiGenerate.missingMetrics.companyInvalid');
    expect(screen.getByLabelText('aiGenerate.missingMetrics.company')).toBeInvalid();
  });

  it('moves focus to the saved status', async () => {
    const user = userEvent.setup();
    render(<MissingMetricsCard report={reportWith([item])} docKind="resume" />);
    await user.type(screen.getByLabelText('aiGenerate.missingMetrics.question'), '40%');
    await user.click(screen.getByRole('button', { name: 'aiGenerate.missingMetrics.save' }));
    await waitFor(() =>
      expect(screen.getByText('aiGenerate.missingMetrics.saved').closest('p')).toHaveFocus()
    );
  });

  it('blocks an empty company', async () => {
    const user = userEvent.setup();
    render(
      <MissingMetricsCard report={reportWith([{ ...item, company: null }])} docKind="resume" />
    );
    await user.type(screen.getByLabelText('aiGenerate.missingMetrics.question'), '40%');
    await user.click(screen.getByRole('button', { name: 'aiGenerate.missingMetrics.save' }));
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(
      screen.getAllByRole('alert').find((a) => a.textContent) as HTMLElement
    ).toBeInTheDocument();
  });

  it('shows an error and no hint when the save fails', async () => {
    // Rejected outside the vi.fn: vitest's mock wrapper re-reports a mock's own rejection as unhandled.
    failSave = true;
    const user = userEvent.setup();
    render(<MissingMetricsCard report={reportWith([item])} docKind="resume" />);
    await user.type(screen.getByLabelText('aiGenerate.missingMetrics.question'), '40%');
    await user.click(screen.getByRole('button', { name: 'aiGenerate.missingMetrics.save' }));
    expect(await screen.findByText('aiGenerate.missingMetrics.saveFailed')).toBeInTheDocument();
    expect(screen.queryByText('aiGenerate.missingMetrics.regenerateHint')).toBeNull();
  });
});
