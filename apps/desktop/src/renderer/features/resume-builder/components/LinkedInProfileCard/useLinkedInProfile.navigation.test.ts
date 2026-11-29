/** Rule 16: a LinkedIn-profile run survives the Résumé builder page unmounting mid-stream. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import { useLinkedInProfileStore } from '@/store/session-store';

import { mockGenerate, resetCardMocks } from './card.test-support';
import { useLinkedInProfile } from './useLinkedInProfile';

vi.mock('@/lib/generate', async () => (await import('./card.test-support')).generateModule);
vi.mock('@ajh/translations', () => ({ useTranslation: () => ({ t: (k: string) => k }) }));

const BASE = { resumeId: 'doc1', resume: 'Jane Doe\nEngineer.', model: 'llama3', canUse: true };
const mount = (p = BASE) => renderHook(() => useLinkedInProfile(p));

beforeEach(async () => {
  await resetCardMocks();
  useLinkedInProfileStore.getState().setLinkedInProfile({ targetRole: 'Engineering Manager' });
});

describe('useLinkedInProfile — survives unmount', () => {
  it('keeps streaming after unmount, shows it in flight on remount, then finished', async () => {
    let onToken: (t: string) => void = () => {};
    let finish: (t: string) => void = () => {};
    let signal: AbortSignal | undefined;
    mockGenerate.mockImplementation((p) => {
      onToken = p.onToken as typeof onToken;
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

    await act(async () => onToken('HEADLINE:\nHi'));
    const second = mount();
    expect(second.result.current.generating).toBe(true);
    expect(second.result.current.raw).toBe('HEADLINE:\nHi');
    expect(second.result.current.targetRole).toBe('Engineering Manager');

    await act(async () => {
      finish('HEADLINE:\nHi there');
      await pending;
    });
    expect(second.result.current.generating).toBe(false);
    expect(second.result.current.raw).toBe('HEADLINE:\nHi there');
  });

  it('shows the finished result on remount when it completed while unmounted', async () => {
    let finish: (t: string) => void = () => {};
    mockGenerate.mockImplementation(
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
      finish('HEADLINE:\nDone while away');
      await pending;
    });
    const second = mount();
    expect(second.result.current.raw).toBe('HEADLINE:\nDone while away');
    expect(second.result.current.generating).toBe(false);
  });

  it('does not show another résumé output', async () => {
    const first = mount();
    await act(async () => first.result.current.generate());
    expect(first.result.current.raw).not.toBe('');
    expect(mount({ ...BASE, resumeId: 'doc2' }).result.current.raw).toBe('');
  });

  it('does not generate without a target role', async () => {
    useLinkedInProfileStore.getState().setLinkedInProfile({ targetRole: '  ' });
    expect(mount().result.current.canGenerate).toBe(false);
  });

  it('drops a superseded run that resolves late', async () => {
    const finishers: Array<(t: string) => void> = [];
    mockGenerate.mockImplementation(
      () =>
        new Promise<string>((res) => {
          finishers.push(res);
        })
    );
    const h = mount();
    let first: Promise<void> = Promise.resolve();
    let second: Promise<void> = Promise.resolve();
    await act(async () => {
      first = h.result.current.generate();
    });
    // Stop, then start again: the first run is superseded while still pending.
    act(() => h.result.current.abort());
    await act(async () => {
      second = h.result.current.generate();
    });
    await act(async () => {
      finishers[1]?.('HEADLINE:\nSecond');
      await second;
    });
    await act(async () => {
      finishers[0]?.('HEADLINE:\nFirst');
      await first;
    });
    expect(h.result.current.raw).toBe('HEADLINE:\nSecond');
    expect(h.result.current.generating).toBe(false);
  });

  it('ignores a token flushed after the run was cancelled', async () => {
    let onToken: (t: string) => void = () => {};
    mockGenerate.mockImplementation((p) => {
      onToken = p.onToken as typeof onToken;
      return new Promise<string>(() => {});
    });
    const h = mount();
    await act(async () => {
      void h.result.current.generate();
    });
    await act(async () => onToken('HEADLINE:\nA'));
    act(() => h.result.current.abort());
    await act(async () => onToken('tail'));
    expect(h.result.current.raw).toBe('HEADLINE:\nA');
    expect(h.result.current.generating).toBe(false);
  });
});
