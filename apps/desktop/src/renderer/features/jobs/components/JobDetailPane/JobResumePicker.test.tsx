/**
 * JobResumePicker — the per-job base-résumé choice: lists every base résumé with its
 * score, sticks a choice for the job URL, "Best fit (automatic)" clears it, and stays
 * out of the way when there is nothing to choose between.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import type { ResumeBestFit } from '@ajh/shared';
import type * as AjhUi from '@ajh/ui';

vi.mock('@ajh/translations', () => ({ useTranslation: () => ({ t: (k: string) => k }) }));

const notifyError = vi.fn();
vi.mock('@ajh/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof AjhUi>()),
  useNotification: () => ({ error: notifyError, success: vi.fn() }),
}));

let bestFit: ResumeBestFit | undefined;
vi.mock('@/features/jobs/providers', () => ({ useRowMatchScore: () => ({ bestFit }) }));

const setPick = vi.fn();
const clearPick = vi.fn();
vi.mock('@/services', () => ({
  useSetJobResumePick: () => ({ mutateAsync: setPick, isPending: false }),
  useClearJobResumePick: () => ({ mutateAsync: clearPick, isPending: false }),
}));

import { JobResumePicker } from './JobResumePicker';

const URL = 'https://jobs.test/1';
const full = { resumeId: 'r1', resumeTitle: 'Fullstack', score: 82 };
const data = { resumeId: 'r2', resumeTitle: 'Data', score: 40 };
const fit = (picked: boolean, winner = full): ResumeBestFit => ({
  ...winner,
  picked,
  perResume: [full, data],
});

const open = () => fireEvent.click(screen.getByRole('button', { name: /jobs\.resumePick\.label/ }));

beforeEach(() => {
  vi.clearAllMocks();
  setPick.mockResolvedValue(undefined);
  clearPick.mockResolvedValue(undefined);
});

describe('JobResumePicker', () => {
  it('renders nothing before the job is scored', () => {
    bestFit = undefined;
    const { container } = render(<JobResumePicker jobId="j" jobUrl={URL} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders nothing with a single base résumé', () => {
    bestFit = { ...full, picked: false, perResume: [full] };
    const { container } = render(<JobResumePicker jobId="j" jobUrl={URL} />);
    expect(container.firstChild).toBeNull();
  });

  it('sticks the chosen base résumé for the job url', async () => {
    bestFit = fit(false);
    render(<JobResumePicker jobId="j" jobUrl={URL} />);
    open();
    fireEvent.click(screen.getByRole('option', { name: /Data/ }));
    await waitFor(() => expect(setPick).toHaveBeenCalledWith({ jobUrl: URL, resumeId: 'r2' }));
    expect(clearPick).not.toHaveBeenCalled();
  });

  it('clears the pick when "Best fit (automatic)" is chosen', async () => {
    bestFit = fit(true, data);
    render(<JobResumePicker jobId="j" jobUrl={URL} />);
    open();
    fireEvent.click(screen.getByRole('option', { name: /jobs\.resumePick\.auto/ }));
    await waitFor(() => expect(clearPick).toHaveBeenCalledWith(URL));
    expect(setPick).not.toHaveBeenCalled();
  });

  it('shows a fixed error when saving the pick fails', async () => {
    bestFit = fit(false);
    setPick.mockRejectedValue(new Error('boom'));
    render(<JobResumePicker jobId="j" jobUrl={URL} />);
    open();
    fireEvent.click(screen.getByRole('option', { name: /Data/ }));
    await waitFor(() =>
      expect(notifyError).toHaveBeenCalledWith({ message: 'jobs.resumePick.error' })
    );
  });
});
