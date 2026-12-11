import { beforeEach, describe, expect, it, vi } from 'vitest';

const invoke = vi.fn();
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...args: unknown[]) => invoke(...args) }));

import { match } from './match';

beforeEach(() => {
  invoke.mockReset().mockResolvedValue(null);
});

describe('match best fit + per-job pick', () => {
  // The Rust commands bind `req` (request structs) or `jobUrl` (bare string); a wrong key
  // is a runtime missing-arg error that typecheck cannot see.
  it('sends each command under the key its Rust signature binds', async () => {
    await match.bestFit({ jobId: 'j1', jobUrl: 'https://x.test/1' });
    expect(invoke).toHaveBeenLastCalledWith('match_best_fit', {
      req: { jobId: 'j1', jobUrl: 'https://x.test/1' },
    });
    await match.getPick('https://x.test/1');
    expect(invoke).toHaveBeenLastCalledWith('job_resume_pick_get', { jobUrl: 'https://x.test/1' });
    await match.setPick({ jobUrl: 'https://x.test/1', resumeId: 'doc-1' });
    expect(invoke).toHaveBeenLastCalledWith('job_resume_pick_set', {
      req: { jobUrl: 'https://x.test/1', resumeId: 'doc-1' },
    });
    await match.clearPick('https://x.test/1');
    expect(invoke).toHaveBeenLastCalledWith('job_resume_pick_clear', {
      jobUrl: 'https://x.test/1',
    });
  });
});
