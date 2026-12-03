/**
 * ColdIntroModal: generate with the brief + language, save as a `cold_intro` row with no
 * job URL, a generic inbox, and reopening a saved row (re-save updates it).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

import type { CompanyResearch, ReferralContact } from '@ajh/shared';
import type * as AjhUi from '@ajh/ui';
import { NotificationProvider } from '@ajh/ui';

import {
  mockGenerateOutreach,
  mockUpsertMutate,
  resetOutreachMocks,
  row,
} from '../OutreachModal/modal.test-support';
import { ColdIntroModal } from './index';

const h = vi.hoisted(() => {
  const ai: { canUse: boolean; reason?: string } = { canUse: true };
  return {
    research: null as CompanyResearch | null,
    rows: [] as unknown[],
    ai,
  };
});

vi.mock('@/services', async () => ({
  ...(await import('../OutreachModal/modal.test-support')).servicesModule,
  useAllReferrals: () => ({ data: h.rows }),
  useCompanyResearch: () => ({ data: h.research, isSuccess: true }),
  useDocumentText: () => ({ data: 'Jane Doe\nSenior Engineer with 8 years of experience.' }),
}));
vi.mock('@/components/ui/AiSetupHint', () => ({
  AiSetupHint: ({ show, reason }: { show: boolean; reason?: string }) =>
    show ? <p data-testid="ai-hint">{reason}</p> : null,
}));
vi.mock('@/hooks/useDefaultResumeId', () => ({ useDefaultResumeId: () => 'doc1' }));
vi.mock('@/lib/generate', async () => {
  const m = await import('../OutreachModal/modal.test-support');
  return {
    ...m.generateModule,
    OUTPUT_LANGUAGES: [
      { code: 'en', endonym: 'English', englishName: 'English' },
      { code: 'de', endonym: 'Deutsch', englishName: 'German' },
    ],
  };
});
vi.mock('@ajh/translations', () => ({ useTranslation: () => ({ t: (k: string) => k }) }));
vi.mock('@/components/ui/ModelSelector', async () => {
  return {
    ...(await import('../OutreachModal/modal.test-support')).modelSelectorModule,
    useCanUseAI: () => h.ai,
  };
});
vi.mock('@ajh/ui', async (importOriginal) => {
  return (await import('../OutreachModal/modal.test-support')).uiModule(
    await importOriginal<typeof AjhUi>()
  );
});

const BRIEF = {
  summary: 'Zeta builds payment software.',
  products: ['Pay'],
  customers: ['Banks'],
  techStack: ['Rust'],
  values: [],
  locations: ['Berlin'],
  hooks: [{ text: 'Congrats on the Pay launch', sourceUrl: 'https://zeta.example/blog' }],
};
const research = (over: Partial<CompanyResearch> = {}): CompanyResearch => ({
  fetchedAt: 1,
  website: 'https://zeta.example',
  pagesVisited: [],
  brief: BRIEF,
  fit: null,
  openRoles: null,
  facts: null,
  news: [],
  github: null,
  warnings: [],
  siteLanguage: 'de',
  ...over,
});
const COMPANY = { id: 7, name: 'Zeta Systems' };
const DRAFT = 'Hi Rita, I saw the Senior Engineer role.';
const GENERATE = /autopilot\.referral\.generate/;
const SAVE = /autopilot\.referral\.save/;

const open = (recipient = { name: 'Ada', role: 'CTO', email: 'ada@zeta.example' }) =>
  render(
    <NotificationProvider>
      <ColdIntroModal company={COMPANY} recipient={recipient} onClose={vi.fn()} />
    </NotificationProvider>
  );

beforeEach(async () => {
  await resetOutreachMocks();
  h.research = research();
  h.rows = [];
  h.ai = { canUse: true };
});

describe('ColdIntroModal', () => {
  it('generates with the brief and the site language, then saves a cold_intro row', async () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: GENERATE }));
    await screen.findByText(DRAFT);
    expect(mockGenerateOutreach).toHaveBeenCalledWith(
      expect.objectContaining({
        purpose: 'cold_intro',
        format: 'email',
        jobTitle: '',
        language: 'de',
        locale: 'de',
        personName: 'Ada',
        companyResearch: {
          summary: BRIEF.summary,
          products: BRIEF.products,
          techStack: BRIEF.techStack,
          values: BRIEF.values,
          hooks: BRIEF.hooks,
        },
      })
    );
    fireEvent.click(screen.getByRole('button', { name: SAVE }));
    expect(mockUpsertMutate).toHaveBeenCalledTimes(1);
    expect(mockUpsertMutate.mock.calls[0]?.[0]).toEqual({
      jobUrl: '',
      companyName: 'Zeta Systems',
      personName: 'Ada',
      personRole: 'CTO',
      recipientEmail: 'ada@zeta.example',
      channel: 'email',
      status: 'draft',
      purpose: 'cold_intro',
      emailDraft: DRAFT,
    });
  });

  it('drafts to a generic inbox without a name and defaults to a site language outside the shared list', async () => {
    h.research = research({ siteLanguage: 'nl', brief: null });
    open({ name: '', role: '', email: 'info@zeta.example' });
    expect(screen.getByText('companies.company.coldNoResearch')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: GENERATE }));
    await screen.findByText(DRAFT);
    const params = mockGenerateOutreach.mock.calls[0]?.[0];
    expect(params).toMatchObject({ personName: '', language: 'nl' });
    expect(params?.companyResearch).toBeUndefined();
    fireEvent.click(screen.getByRole('button', { name: SAVE }));
    expect(mockUpsertMutate.mock.calls[0]?.[0]).toMatchObject({
      personName: '',
      recipientEmail: 'info@zeta.example',
    });
  });

  it('offers an out-of-list default language in the dropdown only', () => {
    h.research = research({ siteLanguage: 'nl' });
    open();
    fireEvent.click(screen.getByLabelText('companies.company.coldLanguage'));
    const names = screen.getAllByRole('option').map((o) => o.textContent);
    expect(names).toHaveLength(3);
    expect(names).toContain('Deutsch');
  });

  it('shows the actual AI-not-ready reason, and stays silent without one', () => {
    h.ai = { canUse: false, reason: 'startOllama' };
    open();
    expect(screen.getByTestId('ai-hint')).toHaveTextContent('startOllama');
  });

  it('shows no hint while the AI state is loading (no reason)', () => {
    h.ai = { canUse: false };
    open();
    expect(screen.queryByTestId('ai-hint')).toBeNull();
  });

  it('shows a saved draft and re-saving updates that row, keeping its status', async () => {
    const saved: ReferralContact = row({
      id: 'cold1',
      jobUrl: '',
      companyName: 'Zeta Systems',
      personName: 'Ada',
      recipientEmail: 'ADA@zeta.example',
      purpose: 'cold_intro',
      status: 'sent',
      notes: 'Met at the meetup',
      linkedinUrl: 'https://linkedin.com/in/ada',
      messageDraft: 'Saved DM',
      emailDraft: 'Subject: Hello\n\nSaved body',
    });
    h.rows = [saved, row({ id: 'other', purpose: 'recruiter', companyName: 'Zeta Systems' })];
    open();
    expect((await screen.findAllByText(/Saved body/)).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: SAVE }));
    expect(mockUpsertMutate.mock.calls[0]?.[0]).toMatchObject({
      id: 'cold1',
      status: 'sent',
      emailDraft: 'Subject: Hello\n\nSaved body',
      // The full-row upsert must not wipe the columns this modal does not edit.
      notes: 'Met at the meetup',
      linkedinUrl: 'https://linkedin.com/in/ada',
      messageDraft: 'Saved DM',
    });
  });
});
