/**
 * ApplicationDetailPage — Prepare and Reach out tabs: each card opens its tool, and the
 * referral / outreach modals open WITHOUT the tailoring flow mounted.
 *
 * Shared mocks + fixtures live in ./test-support.
 */

import { describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';

import { TEST_IDS } from '@ajh/test-ids';

import { renderLoaded } from './test-render';
import { state } from './test-support';

const openCard = (group: 'prepare' | 'reach', tool: string) =>
  fireEvent.click(
    screen.getByRole('button', {
      name: new RegExp(`tools\\.open: applications\\.detail\\.tools\\.${group}\\.${tool}\\.title`),
    })
  );

describe('ApplicationDetailPage — Prepare tab', () => {
  it('shows the three tool cards and no tool body until one is opened', () => {
    state.tab = 'prepare';
    renderLoaded();

    for (const tool of ['interview', 'brief', 'questions']) {
      expect(screen.getByText(`applications.detail.tools.prepare.${tool}.title`)).toBeVisible();
    }
    expect(screen.queryByTestId('questions-modal')).not.toBeInTheDocument();
    expect(
      screen.queryByPlaceholderText('applications.detail.jdPlaceholder')
    ).not.toBeInTheDocument();
  });

  it('opens Application questions as its modal, with the tailoring flow NOT mounted', () => {
    state.tab = 'prepare';
    renderLoaded();
    openCard('prepare', 'questions');

    expect(screen.getByTestId('questions-modal')).toBeInTheDocument();
    expect(screen.queryByTestId(TEST_IDS.documents.tailorFlow)).not.toBeInTheDocument();
  });

  it('opens one tool at a time: Close hides it, opening another swaps it', () => {
    state.tab = 'prepare';
    renderLoaded({ jobDescription: 'A real posting' });
    openCard('prepare', 'brief');
    expect(screen.getByText('A real posting')).toBeInTheDocument();

    openCard('prepare', 'questions');
    expect(screen.queryByText('A real posting')).not.toBeInTheDocument();
    expect(screen.getByTestId('questions-modal')).toBeInTheDocument();
  });
});

describe('ApplicationDetailPage — Reach out tab', () => {
  it('opens the referral modal for this job without mounting TailorFlow', () => {
    state.tab = 'reach';
    state.documentText = 'My résumé text';
    renderLoaded({ jobUrl: 'https://acme.com/job/1' });
    openCard('reach', 'referral');

    expect(screen.getByTestId('referral-modal')).toBeInTheDocument();
    expect(screen.queryByTestId(TEST_IDS.documents.tailorFlow)).not.toBeInTheDocument();
    expect(state.assistantProps.referral).toMatchObject({
      job: { url: 'https://acme.com/job/1' },
      resume: 'My résumé text',
    });
  });

  it('opens the outreach modal with the résumé, again without TailorFlow', () => {
    state.tab = 'reach';
    state.documentText = 'My résumé text';
    renderLoaded({ jobUrl: 'https://acme.com/job/1' });
    openCard('reach', 'outreach');

    expect(screen.getByTestId('outreach-modal')).toBeInTheDocument();
    expect(screen.queryByTestId(TEST_IDS.documents.tailorFlow)).not.toBeInTheDocument();
    expect(state.assistantProps.outreach).toMatchObject({ resume: 'My résumé text' });
  });

  it('keeps Referral and Outreach disabled, with the reason shown, when the application has no job URL', () => {
    state.tab = 'reach';
    renderLoaded({ jobUrl: '' });

    for (const tool of ['referral', 'outreach']) {
      expect(
        screen.getByRole('button', {
          name: new RegExp(`tools\\.open: applications\\.detail\\.tools\\.reach\\.${tool}\\.title`),
        })
      ).toBeDisabled();
    }
    expect(screen.getByText('autopilot.outreach.needsJobUrl')).toBeVisible();
    expect(screen.getByText('applications.detail.tools.reach.referral.needsJobUrl')).toBeVisible();
  });

  it('closing a tool removes its modal', () => {
    state.tab = 'reach';
    renderLoaded({ jobUrl: 'https://acme.com/job/1' });
    openCard('reach', 'referral');
    fireEvent.click(
      screen.getByRole('button', {
        name: /tools\.close: applications\.detail\.tools\.reach\.referral\.title/,
      })
    );

    expect(screen.queryByTestId('referral-modal')).not.toBeInTheDocument();
  });
});
