import { afterEach, describe, expect, it, vi } from 'vitest';

import { queryClient } from './query-client';

afterEach(() => {
  vi.restoreAllMocks();
  queryClient.clear();
});

const SECRET_QUERY = 'jane.doe@example.com';
const SECRET_MESSAGE = 'leaked: jane.doe@example.com';

describe('queryClient failure logging', () => {
  it('logs a failed query as key namespace + error class only', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await queryClient
      .fetchQuery({
        queryKey: ['search', SECRET_QUERY],
        queryFn: () => Promise.reject(new TypeError(SECRET_MESSAGE)),
        retry: false,
      })
      .catch(() => {});

    expect(warn).toHaveBeenCalledTimes(1);
    const line = String(warn.mock.calls[0]?.[0]);
    expect(line).toBe('[query] search failed: TypeError');
    expect(line).not.toContain(SECRET_QUERY);
    expect(line).not.toContain('leaked');
  });

  it('logs a failed mutation as mutation-key namespace + error class only', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await queryClient
      .getMutationCache()
      .build(queryClient, {
        mutationKey: ['jobs', SECRET_QUERY],
        mutationFn: () => Promise.reject(new RangeError(SECRET_MESSAGE)),
      })
      .execute(undefined)
      .catch(() => {});

    expect(warn).toHaveBeenCalledTimes(1);
    const line = String(warn.mock.calls[0]?.[0]);
    expect(line).toBe('[mutation] jobs failed: RangeError');
    expect(line).not.toContain(SECRET_QUERY);
    expect(line).not.toContain('leaked');
  });

  it("logs 'unkeyed' for a mutation without a key", async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await queryClient
      .getMutationCache()
      .build(queryClient, { mutationFn: () => Promise.reject(new Error(SECRET_MESSAGE)) })
      .execute(undefined)
      .catch(() => {});

    expect(String(warn.mock.calls[0]?.[0])).toBe('[mutation] unkeyed failed: Error');
  });
});
