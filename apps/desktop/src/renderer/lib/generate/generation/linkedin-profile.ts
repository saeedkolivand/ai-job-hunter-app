import {
  buildLinkedInProfilePrompt,
  extractPlainText,
  type LinkedInProfilePromptParams,
} from '@ajh/prompts/generate';

import { buildProviderProfile } from '../provider-context';
import { streamGenerate } from './stream';

// LinkedIn profile text is `prose_grounded` like referral drafts: the prompt's
// contract is "every claim traceable to the résumé — no fabrication"
// (`linkedin-profile.ts`). It shares the `referral` temperature step (one
// person-facing-prose surface family, one slider).

/**
 * Stream the LinkedIn headline / About / per-role bullets for the candidate's
 * own profile. Returns the raw marker-formatted text; the caller parses it with
 * `parseLinkedInProfile` (which also enforces LinkedIn's length caps).
 */
export async function generateLinkedInProfile(
  params: LinkedInProfilePromptParams & {
    model: string;
    /** Output language (ISO 639-1); default 'en'. */
    locale?: string;
    onToken?: (tok: string) => void;
    signal?: AbortSignal;
  }
): Promise<string> {
  const { model, locale = 'en', onToken, signal, ...prompt } = params;
  const { system, user } = buildLinkedInProfilePrompt(prompt, buildProviderProfile(model));
  const raw = await streamGenerate(model, system, user, 'referral', 'prose_grounded', {
    onToken,
    locale,
    signal,
  });
  return extractPlainText(raw);
}
