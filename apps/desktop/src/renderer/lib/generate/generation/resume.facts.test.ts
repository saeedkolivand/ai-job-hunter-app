import { describe, expect, it, vi } from 'vitest';

import { generateResume } from './generation';
import { installGenerationHooks, register, streamThrough } from './test-support';

installGenerationHooks();

const META = {
  resumeLanguage: 'en',
  jobAdLanguage: 'en',
  mismatch: false,
  candidateName: 'X',
  jobTitle: 'Y',
  companyName: 'Z',
  targetLanguage: 'en',
  topRequirements: [],
};
const RESUME = 'EXPERIENCE\n\nAcme Payments | Lead | 2021 - Present\n- Built the checkout';
const FACT = { company: 'Acme Payments', title: 'Lead', text: 'Cut load time by 40%' };

/** The system and user messages the REAL generator sends over the mocked IPC. */
async function sentMessages(tier: string, facts?: (typeof FACT)[]) {
  const client = register();
  const call = generateResume(
    RESUME,
    'Job ad',
    META,
    'ats',
    tier,
    vi.fn(),
    'en',
    undefined,
    undefined,
    undefined,
    facts
  );
  await streamThrough(call, 'OUT');
  const req = vi.mocked(client.ai.generatePipeline).mock.calls[0]?.[0];
  const [system, user] = req?.messages ?? [];
  return { system: system?.content ?? '', user: user?.content ?? '' };
}

const CARVE = 'counts as grounded, exactly as <candidate_resume> lines do';

describe('generateResume — achievement facts on the wire', () => {
  it('carries the facts block in the user turn and the carve-out in the system turn', async () => {
    const { system, user } = await sentMessages('llama3', [FACT]);
    expect(user).toContain('- Company: Acme Payments | Title: Lead | Result: Cut load time by 40%');
    expect(system).toContain(CARVE);
    expect(user).toContain(CARVE);
  });

  it('sends neither without facts', async () => {
    const { system, user } = await sentMessages('llama3');
    expect(user).not.toContain('achievement_facts');
    expect(system).not.toContain(CARVE);
  });
});
