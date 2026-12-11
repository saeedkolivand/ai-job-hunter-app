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
vi.mock('@/store/session-store', () => ({
  useSessionStore: (sel: (s: { setSettings: typeof mockSetSettings }) => unknown) =>
    sel({ setSettings: mockSetSettings }),
}));

let docs: unknown[] = [];
vi.mock('@/services', () => ({ useDocuments: () => ({ data: docs }) }));

function Host() {
  const methods = useForm<WizardState>({ defaultValues: { minMatchScore: 0 } as WizardState });
  return (
    <FormProvider {...methods}>
      <StepFilter />
    </FormProvider>
  );
}

describe('StepFilter base-résumé line', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    docs = [{ _id: 'r1', title: 'Fullstack', isBase: true, createdAt: 1 }];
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

  it('warns instead when the library is empty', () => {
    docs = [];
    render(<Host />);
    expect(screen.getByText('autopilot.wizard.filter.noResumes')).toBeInTheDocument();
    expect(screen.queryByText('autopilot.wizard.filter.baseResumes')).toBeNull();
  });
});
