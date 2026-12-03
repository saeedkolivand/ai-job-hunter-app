import { describe, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/react';

import { createMockClient, renderHookWithClient } from '@/test-support';

import { useCompanyOverview, useWebsiteSuggestions } from './use-company-overview';

const overview = {
  key: 'acme',
  displayName: 'Acme',
  applications: [],
  postings: [],
  outreach: [],
  watched: [],
};

describe('company overview service hooks', () => {
  it('useCompanyOverview reads companyOverview.get for the name', async () => {
    const get = vi.fn().mockResolvedValue(overview);
    const { result } = renderHookWithClient(() => useCompanyOverview('Acme'), {
      client: createMockClient({ 'companyOverview.get': get }),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(get).toHaveBeenCalledWith('Acme');
    expect(result.current.data).toEqual(overview);
  });

  it('does not call the backend for a blank name or when disabled', () => {
    const get = vi.fn().mockResolvedValue(overview);
    const suggest = vi.fn().mockResolvedValue({ suggestions: [], warnings: [] });
    const client = createMockClient({
      'companyOverview.get': get,
      'companyOverview.suggestWebsite': suggest,
    });
    renderHookWithClient(() => useCompanyOverview('  '), { client });
    renderHookWithClient(() => useWebsiteSuggestions('Acme', false), { client });
    expect(get).not.toHaveBeenCalled();
    expect(suggest).not.toHaveBeenCalled();
  });

  it('useWebsiteSuggestions asks for suggestions once enabled', async () => {
    const data = {
      suggestions: [{ url: 'https://acme.example', source: 'applyUrl' as const }],
      warnings: [],
    };
    const suggest = vi.fn().mockResolvedValue(data);
    const { result } = renderHookWithClient(() => useWebsiteSuggestions('Acme', true), {
      client: createMockClient({ 'companyOverview.suggestWebsite': suggest }),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(suggest).toHaveBeenCalledWith('Acme');
    expect(result.current.data).toEqual(data);
  });
});
