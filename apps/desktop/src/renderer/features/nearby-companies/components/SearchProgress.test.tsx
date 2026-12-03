import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';

import { createMockClient, withProviders } from '@/test-support';

import { SearchProgress } from './SearchProgress';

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
    act(() => void vi.advanceTimersByTime(7000));
    expect(screen.getByRole('status').textContent).toMatch(/Still searching/);
    act(() => void vi.advanceTimersByTime(8000));
    expect(screen.getByRole('status').textContent).toMatch(/backup service/);
  });

  it('clears the interval on unmount', () => {
    const { unmount } = setup();
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
