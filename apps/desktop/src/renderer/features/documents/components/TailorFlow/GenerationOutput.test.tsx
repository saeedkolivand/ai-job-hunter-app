/**
 * GenerationOutput — output switch wiring and the Job ad side panel.
 * Mocks, props builder and helpers live in `harness.tsx` (see its header).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { TEST_IDS } from '@ajh/test-ids';

import {
  clickJobAdTab,
  clickSourceSubTab,
  renderOutput,
  resetHarness,
} from './GenerationOutput/harness';

beforeEach(resetHarness);

const radio = (name: string) => screen.getByRole('radio', { name: `autopilot.apply.${name}` });
const queryRadio = (name: string) =>
  screen.queryByRole('radio', { name: `autopilot.apply.${name}` });

describe('GenerationOutput', () => {
  // ── 1. Job ad tab shows jobDesc read-only ────────────────────────────────────

  describe('Job ad panel', () => {
    it('shows the jobDesc text in an editable TextArea after clicking the Job ad tab then the source sub-tab', async () => {
      const user = userEvent.setup();
      renderOutput();

      await clickJobAdTab(user);
      // JobAdView defaults to the Summary sub-tab — switch to the source sub-tab.
      await clickSourceSubTab(user);

      // The job description text must be visible in the editable TextArea.
      expect(screen.getByDisplayValue('Full job description text')).toBeInTheDocument();

      // The preview is not replaced — the panel sits BESIDE it.
      expect(screen.getByTestId(TEST_IDS.documents.pdfPreview)).toBeInTheDocument();
    });

    it('shows the summary empty-state Generate button and calls generate on click', async () => {
      const user = userEvent.setup();
      const generate = vi.fn();
      renderOutput({
        jobAdSummary: {
          summary: '',
          generating: false,
          error: null,
          generate,
          language: 'en',
          setLanguage: vi.fn(),
        },
      });

      await clickJobAdTab(user);

      const generateBtn = screen.getByRole('button', {
        name: /autopilot\.apply\.jobAdView\.generateSummary/i,
      });
      expect(generateBtn).toBeInTheDocument();

      await user.click(generateBtn);
      expect(generate).toHaveBeenCalledTimes(1);
    });

    it('selecting a summary language calls setLanguage with the locale code', async () => {
      const user = userEvent.setup();
      const setLanguage = vi.fn();
      renderOutput({
        jobAdSummary: {
          summary: '',
          generating: false,
          error: null,
          generate: vi.fn(),
          language: 'en',
          setLanguage,
        },
      });

      await clickJobAdTab(user);

      // The picker carries an explicit label binding (sr-only <label htmlFor>).
      expect(screen.getByText('autopilot.apply.jobAdView.summaryLanguage')).toHaveAttribute(
        'for',
        'job-ad-summary-language'
      );

      // Summary sub-tab is the default; the language picker lists OUTPUT_LANGUAGES
      // by endonym. Choosing German must forward its locale CODE ('de'), not the
      // display name (which safeLocale would collapse to English).
      await user.click(screen.getByRole('option', { name: 'Deutsch' }));

      expect(setLanguage).toHaveBeenCalledWith('de');
    });

    it('closed by default; the toggle opens and closes it, with aria-expanded and aria-controls only while open', async () => {
      const user = userEvent.setup();
      renderOutput();
      const toggle = screen.getByRole('button', { name: 'autopilot.apply.tabs.jobAd' });

      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      expect(toggle).not.toHaveAttribute('aria-controls');
      expect(document.getElementById('tailor-panel-jobAd')).not.toBeInTheDocument();

      await user.click(toggle);
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      expect(toggle.getAttribute('aria-controls')).toBe('tailor-panel-jobAd');
      expect(document.getElementById('tailor-panel-jobAd')).toBeInTheDocument();

      await user.click(toggle);
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      expect(document.getElementById('tailor-panel-jobAd')).not.toBeInTheDocument();
    });
  });

  describe('Doc switch wiring', () => {
    it.each([
      ['cover', 'resume'],
      ['resume', 'cover'],
    ] as const)(
      'calls setActiveOut("%s") when its option is clicked from the %s view (target="both")',
      async (clicked, active) => {
        const user = userEvent.setup();
        const setActiveOut = vi.fn();
        renderOutput({ target: 'both', activeOut: active, setActiveOut });

        await user.click(radio(`target.${clicked}`));

        expect(setActiveOut).toHaveBeenCalledTimes(1);
        expect(setActiveOut).toHaveBeenCalledWith(clicked);
      }
    );

    it('marks the active document as checked', () => {
      renderOutput({ target: 'both', activeOut: 'cover' });
      expect(radio('target.cover')).toHaveAttribute('aria-checked', 'true');
      expect(radio('target.resume')).toHaveAttribute('aria-checked', 'false');
    });

    it('does not render the Cover option when target="resume"', () => {
      renderOutput({ target: 'resume', activeOut: 'resume' });
      expect(queryRadio('target.cover')).not.toBeInTheDocument();
    });

    // The reported bug's visible half: the list used to be built from `activeOut`,
    // which for a cover-only run (uncorrected `resume`) showed a single option
    // labelled "Resume". Passed the INCONSISTENT prop pair the old code produced.
    it('does not render the Resume option for a cover-only run with nothing saved', () => {
      renderOutput({ target: 'cover', activeOut: 'resume', hasResume: false });
      expect(queryRadio('target.resume')).not.toBeInTheDocument();
      expect(radio('target.cover')).toBeInTheDocument();
    });

    it('keeps the Resume option for a cover-only run on a posting that already has one', () => {
      renderOutput({ target: 'cover', activeOut: 'cover', hasResume: true });
      expect(radio('target.cover')).toBeInTheDocument();
      expect(radio('target.resume')).toBeInTheDocument();
    });

    it('labels the scrollport region with the active document', () => {
      renderOutput({ target: 'both', activeOut: 'cover' });
      const region = screen.getByRole('region', { name: 'autopilot.apply.target.cover' });
      expect(region).toHaveAttribute('tabindex', '0');
    });
  });
});
