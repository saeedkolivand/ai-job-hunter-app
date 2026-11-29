/** Rule 16: an Outreach draft survives the modal unmounting mid-stream (mirrors the referral one). */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import type { OutreachPurpose } from '@/store/session-store';

import {
  mockGenerateOutreach,
  mockGenerateOutreachImprove,
  resetOutreachMocks,
} from './modal.test-support';
import { readOutreachSeed, useOutreachDraft } from './useOutreachDraft';

vi.mock('@/lib/generate', async () => (await import('./modal.test-support')).generateModule);
vi.mock('@ajh/translations', () => ({ useTranslation: () => ({ t: (k: string) => k }) }));

const BASE = {
  jobUrl: 'https://example.com/job/1',
  purpose: 'recruiter' as OutreachPurpose,
  personName: 'Rita',
  personRole: 'Recruiter',
  notes: '',
  companyName: 'Acme',
  jobTitle: 'Engineer',
  resume: 'Jane Doe\nEngineer with 8 years experience.',
  channel: 'email' as const,
  model: 'llama3',
  canUse: true,
};
const mount = (p: typeof BASE = BASE) => renderHook(() => useOutreachDraft(p));

beforeEach(resetOutreachMocks);

describe('useOutreachDraft — survives unmount', () => {
  it('keeps streaming after unmount, shows it in flight on remount, then finished', async () => {
    let onToken: (t: string) => void = () => {};
    let finish: (t: string) => void = () => {};
    let signal: AbortSignal | undefined;
    mockGenerateOutreach.mockImplementation((p) => {
      onToken = (p.onToken as typeof onToken) ?? onToken;
      signal = p.signal as AbortSignal;
      return new Promise<string>((res) => {
        finish = res;
      });
    });

    const first = mount();
    let pending: Promise<void> = Promise.resolve();
    await act(async () => {
      pending = first.result.current.generate();
    });
    first.unmount();
    expect(signal?.aborted).toBe(false);

    await act(async () => onToken('Hi '));
    const second = mount();
    expect(second.result.current.generating).toBe(true);
    expect(second.result.current.draft).toBe('Hi ');
    expect(readOutreachSeed(BASE.jobUrl)?.personName).toBe('Rita');

    await act(async () => {
      finish('Hi Rita');
      await pending;
    });
    expect(second.result.current.generating).toBe(false);
    expect(second.result.current.draft).toBe('Hi Rita');
  });

  it('shows the finished draft on remount when it completed while unmounted', async () => {
    let finish: (t: string) => void = () => {};
    mockGenerateOutreach.mockImplementation(
      () =>
        new Promise<string>((res) => {
          finish = res;
        })
    );
    const first = mount();
    let pending: Promise<void> = Promise.resolve();
    await act(async () => {
      pending = first.result.current.generate();
    });
    first.unmount();
    await act(async () => {
      finish('Done while away');
      await pending;
    });
    const second = mount();
    expect(second.result.current.draft).toBe('Done while away');
    expect(second.result.current.generating).toBe(false);
  });

  it('does not show another job or another purpose draft', async () => {
    const first = mount();
    await act(async () => first.result.current.generate());
    expect(first.result.current.draft).not.toBe('');
    expect(mount({ ...BASE, jobUrl: 'https://example.com/job/2' }).result.current.draft).toBe('');
    expect(mount({ ...BASE, purpose: 'thank_you' }).result.current.draft).toBe('');
  });

  it('drops a superseded run: switching purpose, then resolving the old run, leaves the new draft empty', async () => {
    let onToken: (t: string) => void = () => {};
    let finish: (t: string) => void = () => {};
    mockGenerateOutreach.mockImplementation((p) => {
      onToken = (p.onToken as typeof onToken) ?? onToken;
      return new Promise<string>((res) => {
        finish = res;
      });
    });
    const h = renderHook((p: typeof BASE) => useOutreachDraft(p), { initialProps: BASE });
    let pending: Promise<void> = Promise.resolve();
    await act(async () => {
      pending = h.result.current.generate();
    });
    h.rerender({ ...BASE, purpose: 'thank_you' });
    expect(h.result.current.draft).toBe('');
    expect(h.result.current.generating).toBe(false);

    await act(async () => onToken('late token'));
    await act(async () => {
      finish('late full draft');
      await pending;
    });
    expect(h.result.current.draft).toBe('');
    expect(readOutreachSeed(BASE.jobUrl)?.draft ?? '').toBe('');
  });

  it('a draft written for one recipient is not shown for another', async () => {
    const h = renderHook((p: typeof BASE) => useOutreachDraft(p), { initialProps: BASE });
    await act(async () => h.result.current.generate());
    expect(h.result.current.draft).not.toBe('');
    h.rerender({ ...BASE, personName: 'Bob' });
    expect(h.result.current.draft).toBe('');
    h.rerender(BASE);
    expect(h.result.current.draft).not.toBe('');
  });

  it('drops tokens flushed after a cancel', async () => {
    let onToken: (t: string) => void = () => {};
    mockGenerateOutreach.mockImplementation((p) => {
      onToken = (p.onToken as typeof onToken) ?? onToken;
      return new Promise<string>(() => {});
    });
    const h = mount();
    await act(async () => {
      void h.result.current.generate();
    });
    await act(async () => onToken('Hi '));
    act(() => h.result.current.abort());
    await act(async () => onToken('tail'));
    expect(h.result.current.draft).toBe('Hi ');
    expect(h.result.current.generating).toBe(false);
  });

  it('shows a fixed localized error when generating fails', async () => {
    mockGenerateOutreach.mockRejectedValueOnce(new Error('Stream error: raw provider text'));
    const h = mount();
    await act(async () => h.result.current.generate());
    expect(h.result.current.error).toBe('autopilot.outreach.generateError');
  });

  it('passes the job description to the generator', async () => {
    const h = renderHook(() => useOutreachDraft({ ...BASE, jobDesc: 'Build Rust APIs' }));
    await act(async () => h.result.current.generate());
    expect(mockGenerateOutreach).toHaveBeenCalledWith(
      expect.objectContaining({ jobDesc: 'Build Rust APIs' })
    );
  });

  it('keeps a failed rewrite from destroying the draft', async () => {
    const h = mount();
    await act(async () => h.result.current.generate());
    const original = h.result.current.draft;
    mockGenerateOutreachImprove.mockRejectedValueOnce(new Error('boom'));
    await act(async () => h.result.current.improve('warmer'));
    expect(h.result.current.draft).toBe(original);
    // A fixed localized key, never the raw provider message.
    expect(h.result.current.error).toBe('autopilot.outreach.improveError');
    expect(h.result.current.error).not.toContain('boom');
  });
});
