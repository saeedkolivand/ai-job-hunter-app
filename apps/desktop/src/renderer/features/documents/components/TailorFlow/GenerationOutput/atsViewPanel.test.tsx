/** GenerationOutput — the "what an ATS sees" panel after a résumé export. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { clickJobAdTab, pickAction, renderOutput, resetHarness } from './harness';

vi.mock('@/components/generation/AtsViewPanel', () => ({
  AtsViewPanel: ({ path }: { path: string | null }) =>
    path ? <div data-testid="ats-panel">{path}</div> : null,
}));

beforeEach(resetHarness);

describe('GenerationOutput — ATS view panel', () => {
  it('shows in the Job ad panel for an exported path', async () => {
    const user = userEvent.setup();
    renderOutput({ activeOut: 'resume', atsViewPath: '/out/cv.pdf' });
    expect(screen.queryByTestId('ats-panel')).toBeNull();
    await clickJobAdTab(user);
    expect(screen.getByTestId('ats-panel')).toHaveTextContent('/out/cv.pdf');
  });

  it('the ATS view action opens the Job ad panel', async () => {
    const user = userEvent.setup();
    renderOutput({ activeOut: 'resume', atsViewPath: '/out/cv.pdf' });
    await pickAction(user, 'autopilot.apply.toolbar.atsView');
    expect(screen.getByTestId('ats-panel')).toHaveTextContent('/out/cv.pdf');
    expect(screen.getByRole('button', { name: 'autopilot.apply.tabs.jobAd' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
  });

  it('is hidden without a path (no ATS action either)', async () => {
    const user = userEvent.setup();
    renderOutput({ activeOut: 'resume' });
    await clickJobAdTab(user);
    expect(screen.queryByTestId('ats-panel')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'autopilot.apply.toolbar.actions' }));
    expect(screen.queryByRole('menuitem', { name: 'autopilot.apply.toolbar.atsView' })).toBeNull();
  });

  it('is hidden on the cover letter tab', async () => {
    const user = userEvent.setup();
    renderOutput({ target: 'both', activeOut: 'cover', atsViewPath: '/out/cv.pdf' });
    await clickJobAdTab(user);
    expect(screen.queryByTestId('ats-panel')).toBeNull();
  });
});
