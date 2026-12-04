import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { TEST_IDS } from '@ajh/test-ids';

import { BRIEF, FULL, renderCompany } from './company-fixtures';

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }));

const DE = { ...FULL, siteLanguage: 'de' };
const TRANSLATED = { ...BRIEF, summary: 'Zeta baut Zahlungssoftware.' };

beforeEach(() => vi.clearAllMocks());

describe('TranslatableBrief', () => {
  it('offers the button only when the site language differs from the app language', async () => {
    renderCompany({
      'companyResearch.get': vi.fn().mockResolvedValue({ ...FULL, siteLanguage: 'en-GB' }),
    });
    await screen.findByText(BRIEF.summary);
    expect(screen.queryByTestId(TEST_IDS.companies.briefTranslate)).not.toBeInTheDocument();
  });

  it('translates on click and restores the original with Show original', async () => {
    const user = userEvent.setup();
    const translateBrief = vi.fn().mockResolvedValue(TRANSLATED);
    renderCompany({
      'companyResearch.get': vi.fn().mockResolvedValue(DE),
      'companyResearch.translateBrief': translateBrief,
    });
    const button = await screen.findByTestId(TEST_IDS.companies.briefTranslate);
    expect(button).toHaveTextContent('Translate to English');
    expect(translateBrief).not.toHaveBeenCalled();
    await user.click(button);
    expect(await screen.findByText(TRANSLATED.summary)).toBeInTheDocument();
    expect(translateBrief).toHaveBeenCalledWith(7, 'en');
    await user.click(await screen.findByRole('button', { name: 'Show original' }));
    expect(await screen.findByText(BRIEF.summary)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Translate to English/ }));
    await screen.findByText(TRANSLATED.summary);
    expect(translateBrief).toHaveBeenCalledTimes(1);
  });

  it('keeps the original and shows only the localized message when translating fails', async () => {
    const user = userEvent.setup();
    renderCompany({
      'companyResearch.get': vi.fn().mockResolvedValue(DE),
      'companyResearch.translateBrief': vi.fn().mockRejectedValue(new Error('no provider')),
    });
    await user.click(await screen.findByTestId(TEST_IDS.companies.briefTranslate));
    const error = await screen.findByTestId(TEST_IDS.companies.briefTranslateError);
    expect(error).toHaveTextContent('The brief could not be translated.');
    expect(error).not.toHaveTextContent('no provider');
    expect(screen.getByText(BRIEF.summary)).toBeInTheDocument();
  });

  it('shows the translation after a retry on a remounted page with a cached failure', async () => {
    const user = userEvent.setup();
    const translateBrief = vi
      .fn()
      .mockRejectedValueOnce(new Error('no provider'))
      .mockResolvedValue(TRANSLATED);
    const first = renderCompany({
      'companyResearch.get': vi.fn().mockResolvedValue(DE),
      'companyResearch.translateBrief': translateBrief,
    });
    await user.click(await screen.findByTestId(TEST_IDS.companies.briefTranslate));
    await screen.findByTestId(TEST_IDS.companies.briefTranslateError);
    first.unmount();
    renderCompany({}, undefined, 7, first);
    await user.click(await screen.findByTestId(TEST_IDS.companies.briefTranslate));
    expect(await screen.findByText(TRANSLATED.summary)).toBeInTheDocument();
    expect(translateBrief).toHaveBeenCalledTimes(2);
  });
});
