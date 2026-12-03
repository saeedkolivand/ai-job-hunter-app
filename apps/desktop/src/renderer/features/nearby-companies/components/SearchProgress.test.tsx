import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';

import { createMockClient, withProviders } from '@/test-support';

import { FALLBACK_AFTER_S, SearchProgress, SLOW_AFTER_S } from './SearchProgress';

function setup() {
  return render(<SearchProgress place="Lyon" />, {
    wrapper: withProviders(createMockClient({})),
  });
}

describe('SearchProgress', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows the searching text with the place at 0 s', () => {
    setup();
    expect(screen.getByRole('status').textContent).toMatch(/Lyon/);
  });

  it('switches to the slow then fallback text', () => {
    setup();
    act(() => void vi.advanceTimersByTime(SLOW_AFTER_S * 1000));
    expect(screen.getByRole('status').textContent).toMatch(/Still searching/);
    act(() => void vi.advanceTimersByTime((FALLBACK_AFTER_S - SLOW_AFTER_S) * 1000 - 1000));
    expect(screen.getByRole('status').textContent).toMatch(/Still searching/);
    act(() => void vi.advanceTimersByTime(1000));
    expect(screen.getByRole('status').textContent).toMatch(/backup service/);
  });

  it('clears the interval on unmount', () => {
    const { unmount } = setup();
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
