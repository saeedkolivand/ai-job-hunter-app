import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

import type * as Generate from '@/lib/generate';
import { createMockClient, withProviders } from '@/test-support';

import { useSiblingPages } from './useSiblingPages';

const mockRender = vi.fn();
vi.mock('@/lib/generate', async (importOriginal) => {
  const actual = await importOriginal<typeof Generate>();
  return { ...actual, renderDocumentPreview: (...args: unknown[]) => mockRender(...args) };
});

const create = vi.fn();
const revoke = vi.fn();
let n = 0;
beforeEach(() => {
  n = 0;
  mockRender.mockReset();
  create.mockReset().mockImplementation(() => `blob:${++n}`);
  revoke.mockReset();
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: create });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revoke });
});
afterEach(() => vi.restoreAllMocks());

const params = (text: string) => ({
  text,
  docType: 'cover-letter' as const,
  templateId: 'classic' as const,
  atsMode: false,
});

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

const setup = (initial: ReturnType<typeof params> | null) =>
  renderHook(({ p }) => useSiblingPages(p), {
    initialProps: { p: initial },
    wrapper: withProviders(createMockClient()),
  });

describe('useSiblingPages', () => {
  it('turns the rendered SVGs into URLs and revokes them on close and unmount', async () => {
    mockRender.mockResolvedValue(['<svg>1</svg>', '<svg>2</svg>']);
    const { result, rerender, unmount } = setup(params('one'));
    await waitFor(() => expect(result.current).toEqual(['blob:1', 'blob:2']));

    rerender({ p: null });
    await waitFor(() => expect(result.current).toEqual([]));
    expect(revoke).toHaveBeenCalledWith('blob:1');
    expect(revoke).toHaveBeenCalledWith('blob:2');

    rerender({ p: params('one') });
    await waitFor(() => expect(result.current).toHaveLength(2));
    revoke.mockClear();
    unmount();
    expect(revoke).toHaveBeenCalledTimes(2);
  });

  it('yields no pages and allocates no URLs when the render rejects', async () => {
    mockRender.mockRejectedValue(new Error('boom'));
    const { result } = setup(params('bad'));
    await waitFor(() => expect(mockRender).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(result.current).toEqual([]);
    expect(create).not.toHaveBeenCalled();
  });

  it('ignores an older request that resolves after it was replaced', async () => {
    const older = deferred<string[]>();
    mockRender.mockReturnValueOnce(older.promise).mockResolvedValueOnce(['<svg>new</svg>']);
    const { result, rerender } = setup(params('old'));
    await waitFor(() => expect(mockRender).toHaveBeenCalledTimes(1));
    rerender({ p: params('new') });
    await waitFor(() => expect(result.current).toEqual(['blob:1']));

    older.resolve(['<svg>old1</svg>', '<svg>old2</svg>']);
    await new Promise((r) => setTimeout(r, 20));
    expect(result.current).toEqual(['blob:1']);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('allocates nothing when the viewer closes while the request is in flight', async () => {
    const inflight = deferred<string[]>();
    mockRender.mockReturnValueOnce(inflight.promise);
    const { result, rerender } = setup(params('x'));
    await waitFor(() => expect(mockRender).toHaveBeenCalledTimes(1));
    rerender({ p: null });
    inflight.resolve(['<svg>late</svg>']);
    await new Promise((r) => setTimeout(r, 20));
    expect(result.current).toEqual([]);
    expect(create).not.toHaveBeenCalled();
  });
});
