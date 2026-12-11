/**
 * ApplicationDetailPage — the Prepare / Reach out helpers get the same inputs TailorFlow
 * gave them: résumé seed order, wizard snapshot, URL-upgraded job description, and the
 * "search company" default.
 *
 * Shared mocks + fixtures live in ./test-support.
 */

import { describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';

import type { TailorWizardState } from '@/features/documents/components/TailorFlow/lib/tailor-state';

import { renderLoaded } from './test-render';
import { mockSessionState, state } from './test-support';

const open = (group: 'prepare' | 'reach', tool: string) =>
  fireEvent.click(
    screen.getByRole('button', {
      name: new RegExp(`tools.open: applications.detail.tools.${group}.${tool}.title`),
    })
  );

const outreach = () => state.assistantProps.outreach as { resume: string; jobDesc: string };
const referral = () => state.assistantProps.referral as { resume: string };
const answers = () =>
  state.assistantProps.answers as { resume: string; jobDesc: string; researchCompany: boolean };

const wizardForm = (researchCompany: boolean, resume = 'r') =>
  ({ resume, outputType: 'both', researchCompany }) as TailorWizardState;

const reach = (overrides: Parameters<typeof renderLoaded>[0] = {}) => {
  state.tab = 'reach';
  renderLoaded({ jobUrl: 'https://acme.com/job/1', ...overrides });
  open('reach', 'outreach');
};

describe('assistant résumé input (shared seed resolver)', () => {
  it('prefers the autopilot one-shot seed over the default résumé', () => {
    mockSessionState.applicationApply.applySeedResume = 'seed text';
    state.documentText = 'default text';
    reach();
    expect(outreach().resume).toBe('seed text');
  });

  it('falls back to the default résumé text', () => {
    state.documentText = 'default text';
    reach();
    expect(outreach().resume).toBe('default text');
  });

  it('uses this application wizard snapshot where TailorFlow read the live form', () => {
    state.documentText = 'default text';
    mockSessionState.applicationApply.applyForId = 'app-1';
    mockSessionState.applicationApply.applyWizardForm = wizardForm(false, 'edited in the wizard');
    state.tab = 'reach';
    renderLoaded({ id: 'app-1', jobUrl: 'https://acme.com/job/1' });
    open('reach', 'referral');
    expect(referral().resume).toBe('edited in the wizard');
  });

  it('ignores another application wizard snapshot', () => {
    state.documentText = 'default text';
    mockSessionState.applicationApply.applyForId = 'someone-else';
    mockSessionState.applicationApply.applyWizardForm = wizardForm(false, 'other app résumé');
    reach({ id: 'app-1' });
    expect(outreach().resume).toBe('default text');
  });
});

describe('assistant résumé input while the sticky pick loads', () => {
  it('withholds the résumé (Generate stays disabled) until the pick and its text are ready', () => {
    state.docsData = [{ _id: 'doc-def', isDefault: true }];
    state.documentText = 'default text';
    state.pickLoading = true;
    reach();
    expect(outreach().resume).toBe('');
  });

  it('withholds the résumé while the picked résumé text is still loading', () => {
    state.docsData = [{ _id: 'doc-def', isDefault: true }];
    state.textLoading = true;
    reach();
    expect(outreach().resume).toBe('');
  });

  it('does not wait when a pasted seed already supplies the résumé', () => {
    state.docsData = [{ _id: 'doc-def', isDefault: true }];
    state.pickLoading = true;
    mockSessionState.applicationApply.applySeedResume = 'seed text';
    reach();
    expect(outreach().resume).toBe('seed text');
  });
});

describe('assistant job description (TailorFlow useJobDescription upgrade)', () => {
  it('upgrades a short stored description with the longer one resolved from the URL', () => {
    state.resolvedDescription = 'A much longer, fully resolved posting text.';
    reach({ jobDescription: 'short' });
    expect(outreach().jobDesc).toBe('A much longer, fully resolved posting text.');
  });

  it('keeps the stored description when the URL resolves to something shorter', () => {
    state.resolvedDescription = 'x';
    reach({ jobDescription: 'stored description' });
    expect(outreach().jobDesc).toBe('stored description');
  });
});

describe('Application questions inputs', () => {
  const prepare = (overrides: Parameters<typeof renderLoaded>[0] = {}) => {
    state.tab = 'prepare';
    renderLoaded({ jobDescription: 'A posting', ...overrides });
  };

  it('defaults "search company" to the active model capability', () => {
    state.supportsWebSearch = true;
    prepare();
    expect(answers().researchCompany).toBe(true);
  });

  it('is off when the model cannot web-search', () => {
    prepare();
    expect(answers().researchCompany).toBe(false);
  });

  it('keeps the saved form choice over the capability default', () => {
    state.supportsWebSearch = true;
    mockSessionState.applicationApply.applyForId = 'app-1';
    mockSessionState.applicationApply.applyWizardForm = wizardForm(false);
    prepare({ id: 'app-1' });
    expect(answers().researchCompany).toBe(false);
  });
});
