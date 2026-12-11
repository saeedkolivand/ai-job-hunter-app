/** CreationWizard — "Next" on step 0 explains a pair-cap failure instead of "fill required fields". */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

import { buildDefaults } from '@/features/autopilot/lib/wizard-state';
import { useSessionStore } from '@/store/session-store';

import { CreationWizard } from './index';

let jobPrefs: unknown;
vi.mock('@ajh/ui', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useNotification: () => ({ warning: vi.fn(), error: vi.fn(), success: vi.fn(), info: vi.fn() }),
}));
vi.mock('@ajh/translations', () => ({
  useTranslation: () => ({
    t: (k: string, p?: Record<string, number>) => (p ? `${k}|${JSON.stringify(p)}` : k),
  }),
}));
vi.mock('@/services', () => ({
  useCreateAutopilot: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateAutopilot: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useJobPreferences: () => ({ data: jobPrefs }),
}));
vi.mock('@/features/autopilot/components/wizard-steps/StepTarget', () => ({
  StepTarget: () => null,
}));
vi.mock('@/features/autopilot/components/wizard-steps/StepFilter', () => ({
  StepFilter: () => null,
}));
vi.mock('@/features/autopilot/components/wizard-steps/StepAction', () => ({
  StepAction: () => null,
}));
vi.mock('@/features/autopilot/components/wizard-steps/StepSchedule', () => ({
  StepSchedule: () => null,
}));

const seed = (queries: string[], places: number) =>
  useSessionStore.setState((s) => ({
    autopilot: {
      ...s.autopilot,
      wizardStep: 0,
      editingId: null,
      wizardForm: {
        ...buildDefaults(undefined),
        name: 'Jane search',
        boards: ['a'],
        queries,
        locations: Array.from({ length: places }, (_, i) => ({ location: `City ${i}` })),
      },
    },
  }));

beforeEach(() => {
  vi.clearAllMocks();
  jobPrefs = undefined;
});

describe('CreationWizard — step 0 gate message', () => {
  it('names the pair cap (with counts) when 5 titles x 3 places block Next', async () => {
    seed(['a', 'b', 'c', 'd', 'e'], 3);
    render(<CreationWizard onDone={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByText('autopilot.wizard.next'));
    const msg = await screen.findByText(/common\.searchCapExceeded/);
    expect(msg).toHaveTextContent('"count":15');
    expect(screen.queryByText('autopilot.wizard.validation.missingFields')).toBeNull();
  });

  it('keeps the generic message when a required field is missing', async () => {
    seed([], 0);
    render(<CreationWizard onDone={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByText('autopilot.wizard.next'));
    expect(
      await screen.findByText('autopilot.wizard.validation.missingFields')
    ).toBeInTheDocument();
  });
});

describe('CreationWizard — restoring a draft stashed before leaving for Settings', () => {
  it('keeps the draft when job preferences arrive after mount', async () => {
    seed(['dev'], 1);
    jobPrefs = { location: 'Elsewhere', countryCode: 'DE' };
    render(<CreationWizard onDone={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByText('autopilot.wizard.next'));
    await vi.waitFor(() => expect(useSessionStore.getState().autopilot.wizardStep).toBe(1));
    expect(screen.queryByText('autopilot.wizard.validation.missingFields')).toBeNull();
  });
});
