/**
 * OutreachModal — purpose picker → generate → saved with the right purpose, and the
 * saved list showing only Outreach rows (referral rows belong to ReferralModal).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import type { AutopilotFoundJob } from '@ajh/shared';
import type * as AjhUi from '@ajh/ui';

import { OutreachModal } from './index';
import {
  mockGenerateOutreach,
  mockGenerateOutreachImprove,
  mockUpsertMutate,
  resetOutreachMocks,
  row,
  stub,
} from './modal.test-support';

vi.mock('@/services', async () => (await import('./modal.test-support')).servicesModule);
vi.mock('@/lib/generate', async () => (await import('./modal.test-support')).generateModule);
vi.mock('@ajh/translations', () => ({ useTranslation: () => ({ t: (k: string) => k }) }));
vi.mock('@/components/ui/ModelSelector', async () => {
  return (await import('./modal.test-support')).modelSelectorModule;
});
vi.mock('@ajh/ui', async (importOriginal) => {
  return (await import('./modal.test-support')).uiModule(await importOriginal<typeof AjhUi>());
});

const JOB: AutopilotFoundJob = {
  title: 'Senior Engineer',
  company: 'Acme',
  url: 'https://acme.com/jobs/1',
  foundAt: 1_000,
};
const RESUME = 'Jane Doe\nSenior Engineer with 8 years of experience.';
const DRAFT = 'Hi Rita, I saw the Senior Engineer role.';
const SAVE = /autopilot\.referral\.save/;
const CONNECTION_NOTE = { name: 'autopilot.referral.channel.connection_note' };

beforeEach(resetOutreachMocks);

const open = (appliedAt?: number) =>
  render(<OutreachModal job={JOB} resume={RESUME} appliedAt={appliedAt} onClose={vi.fn()} />);

const pickPurpose = (p: string) =>
  fireEvent.click(screen.getByRole('radio', { name: `autopilot.outreach.purpose.${p}` }));

async function draftFor(name: string) {
  fireEvent.change(screen.getByPlaceholderText('autopilot.outreach.personNamePlaceholder'), {
    target: { value: name },
  });
  fireEvent.click(screen.getByRole('button', { name: /autopilot\.referral\.generate/ }));
  await screen.findByText(DRAFT);
}

describe('OutreachModal — generate and save', () => {
  it.each(['recruiter', 'hiring_manager', 'follow_up', 'thank_you'] as const)(
    'saves a %s draft with that purpose, explicitly',
    async (purpose) => {
      open();
      pickPurpose(purpose);
      await draftFor('Rita Recruiter');

      expect(mockGenerateOutreach).toHaveBeenCalledWith(
        expect.objectContaining({
          purpose,
          personName: 'Rita Recruiter',
          jobTitle: 'Senior Engineer',
        })
      );

      fireEvent.click(screen.getByRole('button', { name: SAVE }));
      expect(mockUpsertMutate).toHaveBeenCalledTimes(1);
      const [req] = mockUpsertMutate.mock.calls[0] ?? [];
      expect(req).toMatchObject({
        purpose,
        personName: 'Rita Recruiter',
        status: 'draft',
        channel: 'email',
        emailDraft: DRAFT,
      });
      expect(req?.id).toBeUndefined();
    }
  );

  it('never persists the typed email address', async () => {
    open();
    fireEvent.change(screen.getByPlaceholderText('autopilot.outreach.emailPlaceholder'), {
      target: { value: 'rita@example.com' },
    });
    await draftFor('Rita');
    fireEvent.click(screen.getByRole('button', { name: SAVE }));
    const [req] = mockUpsertMutate.mock.calls[0] ?? [];
    expect(req).not.toHaveProperty('email');
    expect(JSON.stringify(req)).not.toContain('rita@example.com');
  });

  it('offers a connection note only for a cold introduction', () => {
    open();
    expect(screen.getByRole('radio', CONNECTION_NOTE)).toBeTruthy();
    pickPurpose('thank_you');
    expect(screen.queryByRole('radio', CONNECTION_NOTE)).toBeNull();
  });

  it('falls back to a LinkedIn message when the picked purpose drops the connection note', async () => {
    open();
    fireEvent.click(screen.getByRole('radio', CONNECTION_NOTE));
    pickPurpose('follow_up');
    await draftFor('Rita');
    expect(mockGenerateOutreach).toHaveBeenCalledWith(
      expect.objectContaining({ format: 'linkedin_message' })
    );
  });

  it('passes the days since applying to a follow-up draft', async () => {
    open(Date.now() - 6 * 86_400_000 - 1_000);
    pickPurpose('follow_up');
    await draftFor('Rita');
    expect(mockGenerateOutreach).toHaveBeenCalledWith(
      expect.objectContaining({ daysSinceApplied: 6 })
    );
  });

  it('never lists a cold_intro row (it has no job; the company page owns it)', () => {
    stub.contacts = [
      row({ id: 'cold', personName: 'Cold Carl', purpose: 'cold_intro', jobUrl: '' }),
      row({ id: 'rec', personName: 'Rita Recruiter', purpose: 'recruiter' }),
    ];
    open();
    expect(screen.getByText('Rita Recruiter')).toBeInTheDocument();
    expect(screen.queryByText('Cold Carl')).not.toBeInTheDocument();
  });

  it('updates the same person + purpose in place, never a different purpose or a referral', async () => {
    stub.contacts = [
      row({ id: 'same', personName: 'Rita Recruiter', purpose: 'recruiter', messageDraft: 'old' }),
      row({ id: 'ref', personName: 'Rita Recruiter', purpose: 'referral' }),
      row({ id: 'other', personName: 'Rita Recruiter', purpose: 'thank_you' }),
    ];
    open();
    pickPurpose('recruiter');
    await draftFor('rita recruiter');
    fireEvent.click(screen.getByRole('button', { name: SAVE }));
    const [req] = mockUpsertMutate.mock.calls[0] ?? [];
    expect(req?.id).toBe('same');
    expect(req?.messageDraft).toBe('old');
    expect(req?.purpose).toBe('recruiter');
  });

  it('keeps the existing linkedin url and notes when updating with those fields left empty', async () => {
    stub.contacts = [
      row({
        id: 'same',
        personName: 'Rita',
        purpose: 'recruiter',
        linkedinUrl: 'https://li/rita',
        notes: 'met at a meetup',
        personRole: 'Talent Partner',
      }),
    ];
    open();
    pickPurpose('recruiter');
    await draftFor('Rita');
    fireEvent.click(screen.getByRole('button', { name: SAVE }));
    const [req] = mockUpsertMutate.mock.calls[0] ?? [];
    expect(req).toMatchObject({
      id: 'same',
      linkedinUrl: 'https://li/rita',
      notes: 'met at a meetup',
      personRole: 'Talent Partner',
    });
  });

  it('cannot save a half-streamed draft', async () => {
    mockGenerateOutreach.mockImplementation((p) => {
      (p.onToken as (t: string) => void)('Hi Ri');
      return new Promise<string>(() => {});
    });
    open();
    fireEvent.change(screen.getByPlaceholderText('autopilot.outreach.personNamePlaceholder'), {
      target: { value: 'Rita' },
    });
    fireEvent.click(screen.getByRole('button', { name: /autopilot\.referral\.generate/ }));
    await screen.findByText('Hi Ri');
    const save = screen.getByRole('button', { name: SAVE });
    expect(save).toBeDisabled();
    fireEvent.click(save);
    expect(mockUpsertMutate).not.toHaveBeenCalled();
  });

  it('locks Generate and the contact fields while a save is pending', async () => {
    open();
    await draftFor('Rita');
    stub.pending = true;
    fireEvent.change(screen.getByPlaceholderText('autopilot.outreach.notesPlaceholder'), {
      target: { value: 'x' },
    });
    expect(screen.getByPlaceholderText('autopilot.outreach.personNamePlaceholder')).toBeDisabled();
    expect(screen.getByRole('button', { name: /autopilot\.referral\.generate/ })).toBeDisabled();
  });

  it('Enter in the improve box does nothing while a save is pending, and works afterwards', async () => {
    open();
    await draftFor('Rita');
    const box = screen.getByLabelText('autopilot.referral.improveInstruction');
    fireEvent.change(box, { target: { value: 'warmer' } });
    stub.pending = true;
    fireEvent.change(screen.getByPlaceholderText('autopilot.outreach.notesPlaceholder'), {
      target: { value: 'x' },
    });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(mockGenerateOutreachImprove).not.toHaveBeenCalled();

    stub.pending = false;
    fireEvent.change(screen.getByPlaceholderText('autopilot.outreach.notesPlaceholder'), {
      target: { value: 'xy' },
    });
    fireEvent.keyDown(screen.getByLabelText('autopilot.referral.improveInstruction'), {
      key: 'Enter',
    });
    expect(mockGenerateOutreachImprove).toHaveBeenCalledTimes(1);
  });

  it('passes the job description to the draft', async () => {
    render(<OutreachModal job={JOB} resume={RESUME} jobDesc="Build Rust APIs" onClose={vi.fn()} />);
    await draftFor('Rita');
    expect(mockGenerateOutreach).toHaveBeenCalledWith(
      expect.objectContaining({ jobDesc: 'Build Rust APIs' })
    );
  });

  it('clears the form after a successful save', async () => {
    mockUpsertMutate.mockImplementation((_r, o) => o?.onSuccess?.());
    open();
    await draftFor('Rita');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: SAVE }));
    });
    await waitFor(() =>
      expect(screen.getByPlaceholderText('autopilot.outreach.personNamePlaceholder')).toHaveValue(
        ''
      )
    );
  });
});

describe('OutreachModal — saved list filtering', () => {
  it('lists only Outreach rows, never referral rows', () => {
    stub.contacts = [
      row({ id: '1', personName: 'Ref Person', purpose: 'referral' }),
      row({ id: '2', personName: 'Rita Recruiter', purpose: 'recruiter' }),
      row({ id: '3', personName: 'Thea Thanks', purpose: 'thank_you' }),
    ];
    open();
    expect(screen.getByText('Rita Recruiter')).toBeTruthy();
    expect(screen.getByText('Thea Thanks')).toBeTruthy();
    expect(screen.queryByText('Ref Person')).toBeNull();
    expect(screen.getByText(/autopilot\.outreach\.savedTitle \(2\)/)).toBeTruthy();
  });

  it('marks a row sent without losing its purpose', () => {
    stub.contacts = [row({ id: '2', personName: 'Rita Recruiter', purpose: 'follow_up' })];
    open();
    fireEvent.click(screen.getByRole('radio', { name: 'autopilot.referral.status.sent' }));
    expect(mockUpsertMutate).toHaveBeenCalledWith(
      expect.objectContaining({ id: '2', status: 'sent', purpose: 'follow_up' })
    );
  });
});

describe('OutreachModal — mail app', () => {
  it('opens a mailto only for an email draft with a typed address', async () => {
    const win = vi.spyOn(window, 'open').mockReturnValue(null);
    open();
    await draftFor('Rita');
    expect(screen.queryByRole('button', { name: /autopilot\.outreach\.mailto/ })).toBeNull();

    fireEvent.change(screen.getByPlaceholderText('autopilot.outreach.emailPlaceholder'), {
      target: { value: 'rita@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /autopilot\.outreach\.mailto/ }));
    expect(win).toHaveBeenCalledWith(
      expect.stringContaining('mailto:rita%40example.com'),
      '_blank'
    );
    win.mockRestore();
  });
});
