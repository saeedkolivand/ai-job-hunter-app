// useGeneration — the user's achievement facts reach the prompt and the validators.
import { describe, expect, it, vi } from 'vitest';

import { computeQualityReport, generateResume } from '@/lib/generate';
import { loadFactsForResume } from '@/lib/generate/achievement-facts';

import { installGenerationMocks, runGeneration, setup } from './useGeneration.test-support';

vi.mock('@/lib/generate', async () => (await import('./useGeneration.stubs')).generateMock());
vi.mock('@/lib/generate/achievement-facts', () => ({ loadFactsForResume: vi.fn() }));

installGenerationMocks();

const RESUME =
  'EXPERIENCE\n\nAcme Payments | Lead | 2021 - Present\n- Built the checkout\n\nBeta | 2018';
const FACT = { company: 'Acme Payments', title: 'Lead', text: 'Cut load time by 40%' };

describe('useGeneration — achievement facts wiring', () => {
  it('passes the loaded facts to generateResume and the grounded source to the validator', async () => {
    vi.mocked(loadFactsForResume).mockResolvedValue([FACT]);
    await runGeneration('resume', undefined, RESUME);

    expect(loadFactsForResume).toHaveBeenCalledWith(RESUME);
    expect(vi.mocked(generateResume).mock.calls[0]?.[10]).toEqual([FACT]);
    const params = vi.mocked(computeQualityReport).mock.calls[0]?.[0];
    expect(params?.sourceResume).toBe(
      'EXPERIENCE\n\nAcme Payments | Lead | 2021 - Present\n- Built the checkout\n- Cut load time by 40%\n\nBeta | 2018'
    );
  });

  it('with no facts the source reaches the validator untouched', async () => {
    vi.mocked(loadFactsForResume).mockResolvedValue([]);
    await runGeneration('resume', undefined, RESUME);

    expect(vi.mocked(generateResume).mock.calls[0]?.[10]).toEqual([]);
    expect(vi.mocked(computeQualityReport).mock.calls[0]?.[0]?.sourceResume).toBe(RESUME);
  });

  it('a Cancel during the facts load starts no provider call and touches no output', async () => {
    let release: (v: (typeof FACT)[]) => void = () => {};
    vi.mocked(loadFactsForResume).mockReturnValue(new Promise((r) => (release = r)));
    const h = setup('resume', undefined, RESUME);
    const run = h.handleGenerate();
    h.abortControllerRef.current?.abort();
    release([FACT]);
    await run;

    expect(generateResume).not.toHaveBeenCalled();
    expect(h.m.setResumeOut).toHaveBeenCalledTimes(1); // the initial clear, nothing after
    expect(h.m.setStage).toHaveBeenLastCalledWith('configuring');
  });
});
