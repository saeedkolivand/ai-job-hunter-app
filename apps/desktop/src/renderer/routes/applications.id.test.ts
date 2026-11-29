import { describe, expect, it, vi } from 'vitest';

import { Route } from './applications.$id';

vi.mock('@/features/applications/components/ApplicationDetailPage', () => ({
  ApplicationDetailPage: () => null,
}));

const validate = Route.options.validateSearch as (s: Record<string, unknown>) => {
  tab?: string;
  from?: string;
};

describe('/applications/$id validateSearch', () => {
  it('lands legacy ?tab= values on their mapped tab', () => {
    expect(validate({ tab: 'email' }).tab).toBe('reach');
    expect(validate({ tab: 'interview' }).tab).toBe('prepare');
    expect(validate({ tab: 'brief' }).tab).toBe('prepare');
    expect(validate({ tab: 'timeline' }).tab).toBe('overview');
  });

  it('keeps documents (Tailor deep links) and leaves a missing tab to the Overview default', () => {
    expect(validate({ tab: 'documents' }).tab).toBe('documents');
    expect(validate({}).tab).toBeUndefined();
  });

  it('preserves a known origin and drops an unknown one', () => {
    expect(validate({ from: 'jobs' }).from).toBe('jobs');
    expect(validate({ from: 'elsewhere' }).from).toBeUndefined();
  });
});
