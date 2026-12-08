// The résumé-length picker is opt-in: only hosts that thread the page target through show it.
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';

import { renderStepWith } from './test-support';

vi.mock('@ajh/translations', async () => (await import('./stubs')).translationsMock);
vi.mock('../../../samples', async () => (await import('./stubs')).samplesMock());

const LABEL = /resumeLength/;

describe('StepTemplate — résumé length picker', () => {
  it('is hidden by default (résumé builder host does not pass the target through)', () => {
    renderStepWith(vi.fn(), vi.fn());
    expect(screen.queryByText(LABEL)).not.toBeInTheDocument();
  });

  it('shows for a host that opts in', () => {
    renderStepWith(vi.fn(), vi.fn(), { showPageTarget: true });
    expect(screen.getAllByText(LABEL).length).toBeGreaterThan(0);
  });

  it('stays hidden for a cover-only run even when opted in', () => {
    renderStepWith(vi.fn(), vi.fn(), { showPageTarget: true, target: 'cover' });
    expect(screen.queryByText(LABEL)).not.toBeInTheDocument();
  });
});
