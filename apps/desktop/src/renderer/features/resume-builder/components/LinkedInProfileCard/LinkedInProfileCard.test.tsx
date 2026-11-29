import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockGenerate, mockImport, mockNavigate, resetCardMocks, stub } from './card.test-support';
import { LinkedInProfileCard } from './index';

vi.mock('@/lib/generate', async () => (await import('./card.test-support')).generateModule);
vi.mock('@/services', async () => (await import('./card.test-support')).servicesModule());
vi.mock('@/hooks/useDefaultResumeId', async () =>
  (await import('./card.test-support')).defaultResumeModule()
);
vi.mock(
  '@/components/ui/ModelSelector',
  async () => (await import('./card.test-support')).modelSelectorModule
);
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => mockNavigate }));
vi.mock('@ajh/translations', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}));

beforeEach(resetCardMocks);

async function open() {
  const user = userEvent.setup();
  render(<LinkedInProfileCard />);
  await user.click(screen.getByRole('button', { name: /build\.linkedin\.title/ }));
  return user;
}

describe('LinkedInProfileCard', () => {
  it('without a default résumé explains it, links to résumés and has no generate button', async () => {
    stub.resumeId = null;
    const user = await open();
    expect(screen.getByText('build.linkedin.noResume')).toBeInTheDocument();
    expect(screen.queryByText('build.linkedin.generate')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'build.linkedin.setResume' }));
    expect(mockNavigate).toHaveBeenCalledWith({ to: '/documents' });
  });

  it('fetch success fills the current-profile box', async () => {
    mockImport.mockResolvedValue({
      text: 'Fetched headline\n## Summary\nHello',
      platform: 'linkedin',
    });
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'build.linkedin.fetch' }));
    await user.type(
      screen.getByPlaceholderText('resumeInput.profileUrlPlaceholder'),
      'https://www.linkedin.com/in/jane'
    );
    await user.click(screen.getByRole('button', { name: 'resumeInput.profileUrlImport' }));
    await waitFor(() =>
      expect(screen.getByLabelText('build.linkedin.current')).toHaveValue(
        'Fetched headline\n## Summary\nHello'
      )
    );
    expect(mockImport).toHaveBeenCalledWith('https://www.linkedin.com/in/jane');
  });

  it('fetch failure shows the error and keeps the paste box usable', async () => {
    mockImport.mockResolvedValue({ error: 'Profile is private' });
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'build.linkedin.fetch' }));
    await user.type(
      screen.getByPlaceholderText('resumeInput.profileUrlPlaceholder'),
      'https://www.linkedin.com/in/jane'
    );
    await user.click(screen.getByRole('button', { name: 'resumeInput.profileUrlImport' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('build.linkedin.fetchError');
    const box = screen.getByLabelText('build.linkedin.current');
    await user.type(box, 'pasted text');
    expect(box).toHaveValue('pasted text');
  });

  it('generates, passes the inputs, renders sections and copies one', async () => {
    const user = await open();
    const generate = screen.getByRole('button', { name: 'build.linkedin.generate' });
    expect(generate).toBeDisabled();
    await user.type(screen.getByLabelText('build.linkedin.targetRole'), 'Engineering Manager');
    await user.type(screen.getByLabelText('build.linkedin.current'), 'old about');
    await user.click(generate);

    expect(await screen.findByText('Staff Engineer | Billing')).toBeInTheDocument();
    expect(screen.getByText('I build billing systems.')).toBeInTheDocument();
    expect(screen.getByText('- Led the billing migration')).toBeInTheDocument();
    expect(mockGenerate).toHaveBeenCalledWith(
      expect.objectContaining({
        resume: expect.stringContaining('Led the billing migration'),
        targetRole: 'Engineering Manager',
        currentProfile: 'old about',
        model: 'llama3',
      })
    );

    const copyButtons = screen.getAllByRole('button', { name: 'build.linkedin.copyLabel' });
    await user.click(copyButtons[0] as HTMLElement);
    expect(await navigator.clipboard.readText()).toBe('Staff Engineer | Billing');
    expect(screen.getByText('build.linkedin.copied')).toBeInTheDocument();
  });

  it('shows a fixed localized error, never the raw provider message', async () => {
    mockGenerate.mockRejectedValue(new Error('provider down'));
    const user = await open();
    await user.type(screen.getByLabelText('build.linkedin.targetRole'), 'EM');
    await user.click(screen.getByRole('button', { name: 'build.linkedin.generate' }));
    expect(await screen.findByText('build.linkedin.streamError')).toBeInTheDocument();
    expect(screen.queryByText('provider down')).toBeNull();
  });

  it('shows the raw answer, copyable, when nothing could be parsed', async () => {
    mockGenerate.mockResolvedValue('Sorry, I cannot do that.');
    const user = await open();
    await user.type(screen.getByLabelText('build.linkedin.targetRole'), 'EM');
    await user.click(screen.getByRole('button', { name: 'build.linkedin.generate' }));
    expect(await screen.findByText('Sorry, I cannot do that.')).toBeInTheDocument();
    expect(screen.getByText('build.linkedin.rawLabel')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'build.linkedin.copyLabel' }));
    expect(await navigator.clipboard.readText()).toBe('Sorry, I cannot do that.');
  });

  it('shows a fixed error when the clipboard write fails', async () => {
    const user = await open();
    await user.type(screen.getByLabelText('build.linkedin.targetRole'), 'EM');
    await user.click(screen.getByRole('button', { name: 'build.linkedin.generate' }));
    await screen.findByText('Staff Engineer | Billing');
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('denied'));
    await user.click(
      screen.getAllByRole('button', { name: 'build.linkedin.copyLabel' })[0] as HTMLElement
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('build.linkedin.copyFailed');
  });

  it('does not overwrite text typed while a fetch was in flight', async () => {
    let resolveFetch: (v: unknown) => void = () => {};
    mockImport.mockReturnValue(
      new Promise((res) => {
        resolveFetch = res;
      })
    );
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'build.linkedin.fetch' }));
    await user.type(
      screen.getByPlaceholderText('resumeInput.profileUrlPlaceholder'),
      'https://www.linkedin.com/in/jane'
    );
    await user.click(screen.getByRole('button', { name: 'resumeInput.profileUrlImport' }));
    await user.type(screen.getByLabelText('build.linkedin.current'), 'my own text');
    resolveFetch({ text: 'Fetched', platform: 'linkedin' });
    expect(await screen.findByText('build.linkedin.fetchKept')).toBeInTheDocument();
    expect(screen.getByLabelText('build.linkedin.current')).toHaveValue('my own text');
  });

  it('a fetch that outlives a collapse + reopen does not overwrite newly pasted text', async () => {
    let resolveFetch: (v: unknown) => void = () => {};
    mockImport.mockReturnValue(
      new Promise((res) => {
        resolveFetch = res;
      })
    );
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'build.linkedin.fetch' }));
    await user.type(
      screen.getByPlaceholderText('resumeInput.profileUrlPlaceholder'),
      'https://www.linkedin.com/in/jane'
    );
    await user.click(screen.getByRole('button', { name: 'resumeInput.profileUrlImport' }));
    const toggle = screen.getByRole('button', { name: /build\.linkedin\.title/ });
    await user.click(toggle);
    await user.click(toggle);
    await user.type(screen.getByLabelText('build.linkedin.current'), 'new paste');
    await act(async () => {
      resolveFetch({ text: 'Fetched', platform: 'linkedin' });
    });
    expect(screen.getByLabelText('build.linkedin.current')).toHaveValue('new paste');
  });
});
