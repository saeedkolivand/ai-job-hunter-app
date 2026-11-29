/**
 * GenerationOutput — the results toolbar: Review chip, Customize, Export split,
 * the actions menu and the Edit text ⇄ preview swap.
 * Mocks, props builder and helpers live in `harness.tsx` (see its header).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { TEST_IDS } from '@ajh/test-ids';

import {
  ControlledWrapper,
  GenerationOutput,
  makeProps,
  openCustomize,
  pickAction,
  renderOutput,
  resetHarness,
  startEditing,
  togglePanel,
} from './harness';

beforeEach(resetHarness);

const T = (key: string) => `autopilot.apply.toolbar.${key}`;
const notices = (...ids: string[]) => ids.map((id) => ({ id, node: <p>notice-{id}</p> }));
const reviewChip = () => screen.queryByTestId(TEST_IDS.documents.reviewChip);

describe('Review chip + Review panel', () => {
  it('is hidden when there are no active notices', () => {
    renderOutput();
    expect(reviewChip()).toBeNull();
  });

  it('counts the active notices and toggles the panel (aria-expanded, aria-controls only while open)', async () => {
    const user = userEvent.setup();
    renderOutput({ reviewNotices: notices('weakAnalysis', 'projectsRestored', 'extra') });

    expect(reviewChip()).toHaveTextContent(T('reviewChip'));
    expect(reviewChip()).toHaveAttribute('aria-expanded', 'false');
    expect(reviewChip()).not.toHaveAttribute('aria-controls');
    expect(screen.queryByText('notice-weakAnalysis')).toBeNull();

    await user.click(reviewChip() as HTMLElement);
    expect(reviewChip()).toHaveAttribute('aria-expanded', 'true');
    const panel = document.getElementById(reviewChip()?.getAttribute('aria-controls') ?? '');
    expect(panel).not.toBeNull();
    for (const id of ['weakAnalysis', 'projectsRestored', 'extra']) {
      expect(within(panel as HTMLElement).getByText(`notice-${id}`)).toBeInTheDocument();
    }

    await user.click(reviewChip() as HTMLElement);
    expect(screen.queryByText('notice-weakAnalysis')).toBeNull();
  });

  it('opens the Review panel on first mount when needsReview is set; other notices stay collapsed', () => {
    renderOutput({ reviewNotices: notices('needsReview', 'weakAnalysis') });
    expect(reviewChip()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('notice-needsReview')).toBeInTheDocument();
  });

  it('opens the Review panel when needsReview arrives after mount, once only', async () => {
    const user = userEvent.setup();
    const { rerender } = renderOutput({ reviewNotices: notices('weakAnalysis') });
    expect(reviewChip()).toHaveAttribute('aria-expanded', 'false');

    const late = makeProps({ reviewNotices: notices('needsReview', 'weakAnalysis') });
    rerender(<GenerationOutput {...late} />);
    expect(reviewChip()).toHaveAttribute('aria-expanded', 'true');

    await user.click(reviewChip() as HTMLElement);
    rerender(<GenerationOutput {...late} />);
    expect(reviewChip()).toHaveAttribute('aria-expanded', 'false');
  });

  it('keeps the Review panel collapsed when only weak-analysis / projects-restored are active', () => {
    renderOutput({ reviewNotices: notices('weakAnalysis', 'projectsRestored') });
    expect(reviewChip()).toHaveAttribute('aria-expanded', 'false');
  });

  it('shows only the notices that are active', async () => {
    const user = userEvent.setup();
    renderOutput({ reviewNotices: notices('weakAnalysis') });
    await user.click(reviewChip() as HTMLElement);
    expect(screen.getByText('notice-weakAnalysis')).toBeInTheDocument();
    expect(screen.queryByText('notice-needsReview')).toBeNull();
  });
});

describe('Customize panel', () => {
  it('is closed by default and toggles with aria-expanded / aria-controls', async () => {
    const user = userEvent.setup();
    renderOutput();
    const toggle = screen.getByRole('button', { name: T('customize') });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).not.toHaveAttribute('aria-controls');
    expect(screen.queryByTestId(TEST_IDS.documents.templatePicker)).toBeNull();

    await openCustomize(user);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle.getAttribute('aria-controls')).toBe('tailor-panel-customize');
    expect(screen.getByTestId(TEST_IDS.documents.templatePicker)).toBeInTheDocument();
  });

  it('more than one panel can be open at once', async () => {
    const user = userEvent.setup();
    renderOutput({ reviewNotices: notices('weakAnalysis') });
    await openCustomize(user);
    await user.click(reviewChip() as HTMLElement);
    await togglePanel(user, 'autopilot.apply.tabs.jobAd');
    expect(screen.getByTestId(TEST_IDS.documents.templatePicker)).toBeInTheDocument();
    expect(screen.getByText('notice-weakAnalysis')).toBeInTheDocument();
    expect(document.getElementById('tailor-panel-jobAd')).toBeInTheDocument();
  });
});

describe('Export', () => {
  it('the primary button exports a PDF directly', async () => {
    const user = userEvent.setup();
    const onExport = vi.fn();
    renderOutput({ onExport });
    await user.click(screen.getByRole('button', { name: T('exportPdf') }));
    expect(onExport).toHaveBeenCalledExactlyOnceWith('pdf');
  });

  it('the format chevron opens the existing picker, which still offers every format', async () => {
    const user = userEvent.setup();
    const setExportOpen = vi.fn();
    const onExport = vi.fn();
    const { rerender } = renderOutput({ setExportOpen, onExport });
    await user.click(screen.getByRole('button', { name: T('exportFormat') }));
    expect(setExportOpen).toHaveBeenCalledWith(true);

    // The parent owns `exportOpen`; reopen the picker the way it would.
    const { GenerationOutput, makeProps } = await import('./harness');
    rerender(<GenerationOutput {...makeProps({ setExportOpen, onExport, exportOpen: true })} />);
    const formats = await screen.findAllByRole('button', { name: /aiGenerate.download/ });
    expect(formats).toHaveLength(3);
    await user.click(formats[1] as HTMLElement); // EXPORT_FORMATS order: pdf, docx, txt
    expect(onExport).toHaveBeenCalledTimes(1);
    expect(onExport).toHaveBeenCalledWith('docx');
  });

  it('both export buttons are disabled with no output', () => {
    renderOutput({ output: '' });
    expect(screen.getByRole('button', { name: T('exportPdf') })).toBeDisabled();
    expect(screen.getByRole('button', { name: T('exportFormat') })).toBeDisabled();
  });
});

describe('Actions menu', () => {
  it('lists Copy, Edit text, Runs, Regenerate and ATS view', async () => {
    const user = userEvent.setup();
    renderOutput({
      editable: true,
      atsViewPath: '/out/cv.pdf',
      onRegenerate: vi.fn(),
      onShowRuns: vi.fn(),
    });
    await user.click(screen.getByRole('button', { name: T('actions') }));
    const labels = screen.getAllByRole('menuitem').map((i) => i.textContent);
    expect(labels).toEqual([
      'autopilot.apply.copy',
      T('editText'),
      'pipeline.runs.title',
      'autopilot.apply.wizard.results.regenerate',
      T('atsView'),
    ]);
  });

  it('omits Runs, Regenerate and ATS view when there is nothing behind them', async () => {
    const user = userEvent.setup();
    renderOutput({ editable: true });
    await user.click(screen.getByRole('button', { name: T('actions') }));
    expect(screen.getAllByRole('menuitem').map((i) => i.textContent)).toEqual([
      'autopilot.apply.copy',
      T('editText'),
    ]);
  });

  it('Copy, Runs and Regenerate call their handlers', async () => {
    const user = userEvent.setup();
    const onCopy = vi.fn();
    const onRegenerate = vi.fn();
    const onShowRuns = vi.fn();
    renderOutput({ onCopy, onRegenerate, onShowRuns });
    await pickAction(user, 'autopilot.apply.copy');
    await pickAction(user, 'pipeline.runs.title');
    await pickAction(user, 'autopilot.apply.wizard.results.regenerate');
    expect(onCopy).toHaveBeenCalledTimes(1);
    expect(onShowRuns).toHaveBeenCalledTimes(1);
    expect(onRegenerate).toHaveBeenCalledTimes(1);
  });

  it('Copy is disabled with no output; Edit text is disabled while the document is locked', async () => {
    const user = userEvent.setup();
    renderOutput({ output: '', editable: false });
    await user.click(screen.getByRole('button', { name: T('actions') }));
    expect(screen.getByRole('menuitem', { name: 'autopilot.apply.copy' })).toBeDisabled();
    expect(screen.getByRole('menuitem', { name: T('editText') })).toBeDisabled();
  });

  it('shows the copied label after a copy', async () => {
    const user = userEvent.setup();
    renderOutput({ copied: true });
    await user.click(screen.getByRole('button', { name: T('actions') }));
    expect(screen.getByRole('menuitem', { name: 'autopilot.apply.copied' })).toBeInTheDocument();
  });
});

describe('Edit text', () => {
  it('shows the preview only, then swaps it for the editor and back with Done', async () => {
    const user = userEvent.setup();
    renderOutput({ editable: true });

    expect(screen.getByTestId(TEST_IDS.documents.pdfPreview)).toBeInTheDocument();
    expect(screen.queryByTestId(TEST_IDS.documents.editableOutput)).toBeNull();

    await startEditing(user);
    expect(screen.getByTestId(TEST_IDS.documents.editableOutput)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: T('done') }));
    expect(screen.queryByTestId(TEST_IDS.documents.editableOutput)).toBeNull();
    expect(screen.getByTestId(TEST_IDS.documents.pdfPreview)).toBeInTheDocument();
  });

  it('Done flushes a pending edit (onEdit called, preview shows it) before returning to the preview', async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    render(<ControlledWrapper {...makeProps({ editable: true, onEdit })} />);
    await startEditing(user);

    const box = screen.getByTestId(TEST_IDS.documents.editableInput);
    fireEvent.input(Object.assign(box, { textContent: 'Typed just now' }));
    await user.click(screen.getByRole('button', { name: T('done') }));

    expect(onEdit).toHaveBeenCalledWith('Typed just now');
    expect(screen.queryByTestId(TEST_IDS.documents.editableOutput)).toBeNull();
    expect(screen.getByTestId(TEST_IDS.documents.pdfPreview)).toHaveTextContent('Typed just now');
  });

  it('shows the hand-edit tip only while editing', async () => {
    const user = userEvent.setup();
    renderOutput({
      editable: true,
      report: { schemaVersion: 2, pipeline: 'fast', generatedAt: 1 },
    });
    const nudge = () => screen.queryByText('quality.nudge.message');

    expect(nudge()).toBeNull();
    await startEditing(user);
    expect(nudge()).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: T('done') }));
    expect(nudge()).toBeNull();
  });
});
