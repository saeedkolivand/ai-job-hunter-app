import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

import { useCompanyPrefill } from './useCompanyPrefill';

describe('useCompanyPrefill', () => {
  it('applies the company once on arrival and not again on re-render', () => {
    const apply = vi.fn();
    const { rerender } = renderHook(({ c }) => useCompanyPrefill(c, apply), {
      initialProps: { c: 'Acme' },
    });
    rerender({ c: 'Acme' });
    rerender({ c: 'Acme' });
    expect(apply).toHaveBeenCalledTimes(1);
    expect(apply).toHaveBeenCalledWith('Acme');
  });

  it('does nothing without a company, then applies when one arrives', () => {
    const apply = vi.fn();
    const { rerender } = renderHook(({ c }) => useCompanyPrefill(c, apply), {
      initialProps: { c: undefined as string | undefined },
    });
    expect(apply).not.toHaveBeenCalled();
    rerender({ c: '' });
    expect(apply).not.toHaveBeenCalled();
    rerender({ c: 'Zeta' });
    expect(apply).toHaveBeenCalledWith('Zeta');
  });

  it('re-applies for a distinct value but uses the latest callback', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderHook(({ c, fn }) => useCompanyPrefill(c, fn), {
      initialProps: { c: 'A', fn: first },
    });
    rerender({ c: 'B', fn: second });
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledWith('B');
  });

  it('applies once even when React re-runs the effect (StrictMode)', () => {
    const apply = vi.fn();
    renderHook(() => useCompanyPrefill('Acme', apply), { wrapper: StrictMode });
    expect(apply).toHaveBeenCalledTimes(1);
  });
});
