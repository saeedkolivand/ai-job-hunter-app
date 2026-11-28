import {
  buildOutreachImprovePrompt,
  buildOutreachPrompt,
  extractPlainText,
  type OutreachPromptParams,
} from '@ajh/prompts/generate';

import { buildProviderProfile } from '../provider-context';
import { streamGenerate } from './stream';

// Outreach messages are `prose_grounded` like referral drafts: the prompt's contract
// is "grounded only in the candidate's résumé — no fabrication" (`outreach.ts`).
// They share the `referral` temperature step — one surface family, one slider.

interface StreamOpts {
  model: string;
  /** Message language so it streams in the right locale (default 'en'). */
  locale?: string;
  onToken?: (tok: string) => void;
  signal?: AbortSignal;
}

async function run(
  { model, locale = 'en', onToken, signal }: StreamOpts,
  prompt: { system: string; user: string }
): Promise<string> {
  const raw = await streamGenerate(
    model,
    prompt.system,
    prompt.user,
    'referral',
    'prose_grounded',
    {
      onToken,
      locale,
      signal,
    }
  );
  return extractPlainText(raw);
}

/**
 * Draft one Outreach message (recruiter / hiring manager intro, follow-up,
 * thank-you) for the SELECTED format only. Person details and notes are
 * user-typed; nothing is fetched (ADR-011).
 */
export function generateOutreach(params: OutreachPromptParams & StreamOpts): Promise<string> {
  const { model, locale, onToken, signal, ...prompt } = params;
  return run(
    { model, locale, onToken, signal },
    buildOutreachPrompt(prompt, buildProviderProfile(model))
  );
}

/**
 * Revise an Outreach draft per a user instruction.
 *
 * SECURITY: `instruction` MUST be user-originated — it is obeyed as a live directive.
 */
export function generateOutreachImprove(
  params: OutreachPromptParams & StreamOpts & { draft: string; instruction: string }
): Promise<string> {
  const { model, locale, onToken, signal, ...prompt } = params;
  return run(
    { model, locale, onToken, signal },
    buildOutreachImprovePrompt(prompt, buildProviderProfile(model))
  );
}
