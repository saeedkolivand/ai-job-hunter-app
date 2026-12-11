import { FormProvider, useForm } from 'react-hook-form';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { WizardState } from '@/features/autopilot/types';

import { StepFilter } from './index';

vi.mock('@ajh/translations', () => ({ useTranslation: () => ({ t: (k: string) => k }) }));

const mockNavigate = vi.fn();
vi.mock('@tanstack/react-router', () => ({ useRouter: () => ({ navigate: mockNavigate }) }));

const mockSetSettings = vi.fn();
const mockSetAutopilot = vi.fn();
vi.mock('@/store/session-store', () => ({
  useSessionStore: (sel: (s: Record<string, unknown>) => unknown) =>
    sel({ setSettings: mockSetSettings, setAutopilot: mockSetAutopilot }),
}));

let docs: unknown[] = [];
vi.mock('@/services', () => ({ useDocuments: () => ({ data: docs }) }));

function Host() {
  const methods = useForm<WizardState>({
    defaultValues: { minMatchScore: 0, name: 'Draft' } as WizardState,
  });
  return (
    <FormProvider {...methods}>
      <StepFilter />
    </FormProvider>
  );
}

describe('StepFilter base-résumé line', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    docs = [{ _id: 'r1', title: 'Fullstack', isBase: true, createdAt: 1, text: 'cv text' }];
  });

  it('says jobs are scored against the base résumés, with no pasted-résumé field', () => {
    render(<Host />);
    expect(screen.getByText('autopilot.wizard.filter.baseResumes')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /resume/i })).toBeNull();
  });

  it('opens Settings on the résumé section from the link', async () => {
    render(<Host />);
    await userEvent.click(
      screen.getByRole('button', { name: 'autopilot.wizard.filter.manageResumes' })
    );
    expect(mockSetSettings).toHaveBeenCalledWith({ activeSection: 'resume' });
    expect(mockNavigate).toHaveBeenCalledWith({ to: '/settings' });
  });

  it('stashes the live wizard draft before leaving for Settings', async () => {
    render(<Host />);
    await userEvent.click(
      screen.getByRole('button', { name: 'autopilot.wizard.filter.manageResumes' })
    );
    expect(mockSetAutopilot).toHaveBeenCalledWith({
      wizardForm: expect.objectContaining({ name: 'Draft' }),
    });
  });

  it('warns when the default base résumé is blank, even with a usable unmarked one', () => {
    docs = [
      { _id: 'blank', title: 'Blank', isDefault: true, createdAt: 1, text: '  ' },
      { _id: 'ok', title: 'Usable', createdAt: 2, text: 'real text' },
    ];
    render(<Host />);
    expect(screen.getByText('autopilot.wizard.filter.noResumes')).toBeInTheDocument();
  });

  it('warns instead when there is no usable résumé', () => {
    docs = [];
    render(<Host />);
    expect(screen.getByText('autopilot.wizard.filter.noResumes')).toBeInTheDocument();
    expect(screen.queryByText('autopilot.wizard.filter.baseResumes')).toBeNull();
  });
});
