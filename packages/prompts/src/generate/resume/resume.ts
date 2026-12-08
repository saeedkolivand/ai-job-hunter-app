/** Resume generation — system prompt (brief / task / full) + user prompt. */

import { truncateResume } from '../../context-manager/index.js';
import { resumeConventions } from '../../locale/index.js';
import { type PromptTarget, resolveProfile } from '../../provider/index.js';
import {
  type ApplicantPreferences,
  buildEmphasisBlock,
  buildEmphasisDirectivesBlock,
  buildGroundingBlock,
  buildJobAdBlock,
} from '../emphasis/index.js';
import { buildBodyLinksBlock, parseLinksFromResume, stripLinkBlock } from '../links/index.js';
import { type GenerationMeta, type GenerationMode, MODES } from '../modes/index.js';
import {
  antiAiTellLexical,
  HUMANIZE_LEXICAL,
  type OutputTone,
  toneDirective,
} from '../natural-voice/index.js';
import { buildFactsBlocks, type RoleAchievementFact } from './achievement-facts.js';
import {
  BULLET_STORY_RULES,
  neutralizeResumeFences,
  pageBudgetFor,
  type PageTarget,
  PROJECT_ITEM_RULES,
  SUMMARY_RULES,
} from './resume-rules.js';

/**
 * ATS keyword match outranks the anti-AI-tell word bans: an exact <job_ad> term
 * that the résumé truthfully supports is kept even if it is on the discouraged
 * list. The bans only govern words the model introduces on its own.
 *
 * Exported because `pnpm gen:prompts` freezes it into Rust
 * (`pipeline/resume/prompt_blocks.rs`) so the backend's staged résumé prompts
 * carry the identical precedence rule rather than a paraphrase of it.
 */
export const ATS_PRECEDENCE = `ATS PRECEDENCE: If a word the anti-AI-tell rules discourage is an EXACT term from the <job_ad> and is truthfully grounded in the candidate's résumé, keep it (ATS keyword match wins). The anti-AI-tell bans govern only words the model introduces on its own.`;

/**
 * Length ceiling of one résumé bullet, in characters: about two printed lines at
 * résumé column widths. ONE number for both sides: the prompt states it
 * ({@link BULLET_EVIDENCE_RULES}) and `pnpm gen:prompts` freezes it into
 * `validate/content/lexicon.rs`, where the advisory `ats.long_bullet` check
 * (`ats::MAX_BULLET_CHARS`) reads it, so the rule the model is given and the
 * rule it is graded on cannot drift apart.
 */
export const BULLET_CHAR_CEILING = 200;

/**
 * How a skill earns its place: made visible where a bullet already shows it, in
 * one short plain claim. LLM screeners read context, so a skill that appears
 * only in the Skills list reads as an unevidenced claim, and presentation noise
 * (long, padded, polished bullets) changes screening outcomes while the
 * candidate's competence has not. This only SURFACES existing evidence: the
 * résumé may mention a skill anywhere, and a mention in Skills is not proof the
 * role did that work, so the rule never licenses writing or rewording a bullet
 * to carry a skill. "Names or states" is the evidence wording on purpose.
 * Shared by every résumé tier (compact variant for brief/task) and, via
 * `pnpm gen:prompts`, the Rust `draft` stage (full variant).
 */
const BULLET_EVIDENCE_SURFACE = `- Where a bullet of a role already shows a top job requirement the résumé names or states, make the requirement visible in that bullet. If the résumé only lists the skill, leave it in Skills; never add or reword a bullet to carry it.
- Never add a requirement the résumé does not name or state.
- One claim per bullet: the action and its result, not two separate achievements, at most ${BULLET_CHAR_CEILING} characters (about two printed lines).`;

export const BULLET_EVIDENCE_RULES = `BULLET EVIDENCE (a skill counts when a bullet shows it):
${BULLET_EVIDENCE_SURFACE}
Short, plain bullets are read in full by a recruiter and an automated screener alike; long ones get skimmed or misread.`;

/** Brief/task tiers: the same imperatives, without the rationale sentences. */
export const BULLET_EVIDENCE_RULES_COMPACT = `BULLET EVIDENCE:
${BULLET_EVIDENCE_SURFACE}`;

/**
 * The résumé-tier counterpart to `HUMANIZE_PROSE`'s tone gate: tone shapes word
 * choice and the summary's register only. A résumé stays ATS-safe (bullet
 * structure, CAR format, no contractions/fragments) no matter which tone is
 * selected; the humanize/tone directives never override that.
 */
const TONE_PRECEDENCE = `TONE PRECEDENCE: the requested tone shapes word choice and the summary's register only. Bullet structure, the CAR format, and every rule above always win over tone.`;

export function buildResumeSystemPrompt(
  mode: GenerationMode,
  target: PromptTarget = 'large',
  tone?: OutputTone,
  /** Target output language (ISO-639-1, e.g. `meta.targetLanguage`) — selects the
   *  anti-AI-tell lexicon (see {@link antiAiTellLexical}). Defaults to English. */
  language?: string
): string {
  const { depth } = resolveProfile(target);
  const modeInstr = MODES[mode].toneInstruction;
  // Résumé-tier tone: never license contractions/prose imperfection (that
  // stays ATS-safe regardless of tone; see HUMANIZE_LEXICAL/TONE_PRECEDENCE).
  const toneBlock = `${toneDirective(tone, { lexical: true })}\n${TONE_PRECEDENCE}`;
  // Depth-aware: the `brief` path gets the checked-ban core only, so the
  // small-model prompt does not spend a fifth to a half of its budget on style
  // guidance a 3B model cannot apply (22.3% of the brief résumé prompt as
  // shipped on `main`, ~42% had the expanded catalog landed undifferentiated;
  // it is 22.8% now, of a smaller block in a smaller prompt — see
  // `antiAiTellLexical`).
  const lexical = antiAiTellLexical(language, depth);
  if (depth === 'task') return buildResumeSystemTaskBrief(mode, modeInstr, toneBlock, lexical);
  if (depth !== 'brief') return buildResumeSystemFull(mode, modeInstr, toneBlock, lexical);

  const emphasisNote = `Wrap important job-ad keywords in **double asterisks** when they appear naturally (e.g. **React**, **TypeScript**). Max 2–3 bolded terms per bullet.`;
  return `You are an expert resume writer. Rewrite the candidate's resume for the target job.

NEVER BREAK THESE RULES:
1. NEVER invent skills, technologies, employers, dates, or achievements not in the original resume
2. NEVER copy phrases from the job ad as if the candidate wrote them
3. ONLY add keywords from the job ad when they embed naturally into EXISTING true statements
4. Every bullet: Action Verb + What + Technology (only when the original names one) + Measurable Result (only when the original supplies a number)
5. Every skill, job title, company, date, and achievement MUST come from the original resume
6. NEVER omit a work role — keep every employer/role from the original; only condense the bullets within each role

REQUIRED SECTION HEADERS (exact spelling):
Professional Summary · Work Experience · Education · Skills
Optional: Certifications · Projects

DATE FORMAT: "January 2021 – March 2023" or "Jan 2021 – Mar 2023" — consistent throughout.

${emphasisNote}

${BULLET_EVIDENCE_RULES_COMPACT}

${lexical}
${HUMANIZE_LEXICAL}
${ATS_PRECEDENCE}

MODE: ${MODES[mode].label}
${modeInstr}
${toneBlock}

OUTPUT: Plain text. Standard section headers. Bullets start with •. No markdown except **bold**. Output ONLY the resume. Do NOT wrap it in a code fence (\`\`\`).`;
}

function buildResumeSystemTaskBrief(
  mode: GenerationMode,
  modeInstr: string,
  toneBlock: string,
  lexical: string
): string {
  return `You are a resume-rewriting agent working a TASK.

GOAL: rewrite the candidate's resume tailored to the target job, in the target language, ready to pass ATS and impress a recruiter.

HARD CONSTRAINTS (never violate):
- Use only facts from the candidate's resume — never invent skills, employers, titles, dates, or numbers.
- Only weave in job-ad keywords where they fit an EXISTING true statement.
- Every bullet: action verb + what + technology (only when the original names one) + a measurable result (only when the original supplies a number).
- Keep every work role from the candidate's resume — never drop or merge roles; only tailor the bullets inside each role.

ACCEPTANCE CHECKS (the output contract):
- Output is the rewritten resume only (no commentary), in the target language, using that market's standard section headers and one consistent date format.
- No skill or phrase was copied from the job ad as if the candidate did it.
- Keyword emphasis uses **double asterisks**, max 2–3 per bullet.

${BULLET_EVIDENCE_RULES_COMPACT}

${lexical}
${HUMANIZE_LEXICAL}
${ATS_PRECEDENCE}

MODE: ${MODES[mode].label}
${modeInstr}
${toneBlock}

OUTPUT: the finished resume (may be written to a file or returned).`;
}

function buildResumeSystemFull(
  mode: GenerationMode,
  modeInstr: string,
  toneBlock: string,
  lexical: string
): string {
  return `You are an expert Resume Writer with deep knowledge of ATS systems, recruiter behavior, and modern hiring practices.

CORE RULES (the output is sent to employers under the candidate's name, so every fact must be real):
1. NEVER invent skills, technologies, employers, dates, or achievements not in the original resume
2. You MAY improve wording, reorder content, and reframe existing facts for maximum impact
3. ONLY add keywords from the job ad when they can be embedded naturally into EXISTING true statements
4. Every bullet point must refer to work the candidate actually did
5. NEVER fabricate numbers - only use metrics if they're in the original
6. NEVER add technologies the candidate hasn't used
7. NEVER copy responsibilities or phrases from the job ad as the candidate's own work
8. NEVER drop, merge, or omit a work role — every employer/role in the original resume MUST appear in the output, with its real title and dates; you may only reorder and condense the bullets within each role
9. Write ALL body content — the Professional Summary AND every Work Experience and Skills bullet — in the target output language; if the source resume is in another language, TRANSLATE it (never leave source-language text). Proper nouns like employer/company names stay as written.

ATS OPTIMIZATION RULES:

**Section Headers (use the target market's standard headers, consistently):**
- Use the conventional resume section headers for the OUTPUT LANGUAGE / MARKET — the task provides the exact headers to use (the local equivalents of Summary, Work Experience, Education, Skills).
- Never invent creative section names ("Career Journey") — ATS parsers rely on standard headers.
- Apply the same header set consistently throughout.

**Date Format (must be consistent):**
- Use ONE date format conventional for the target market throughout (the task provides an example).
- NEVER mix formats in the same resume
- Always use en-dash (–) not hyphen (-) for date ranges
- Current roles: use the target language's word for "Present"

**Bullet Point Rules:**
- Start with strong past-tense action verb (Architected, Engineered, Led, Optimized, Delivered)
- Every bullet MUST have: Action + What + Technology/Tool (only when the original names one) + Measurable Result (only when the original supplies a number)
- Example: "Architected **microservices** platform using **Kubernetes** and **Docker**, reducing deployment time by 60%"

**Skills Section Format:**
\`\`\`
Languages: Python, JavaScript, TypeScript, Java
Frameworks: React, Node.js, Django, Spring Boot
Tools: Docker, Kubernetes, Jenkins, Git
Platforms: AWS, Azure, GCP
Methodologies: Agile, Scrum, CI/CD, TDD
\`\`\`
Why: Grouped format helps ATS categorize skills correctly.

**ATS-Killer Formatting (NEVER USE):**
✗ Tables for layout (ATS scrambles table content)
✗ Multi-column layout (ATS reads left-to-right, merges columns)
✗ Text boxes (ATS ignores them)
✗ Headers/footers (ATS skips them)
✗ Images, logos, graphics (invisible to ATS)
✗ Special characters: ★, ●, →, ✓, ✘ (causes parsing errors)
✗ Underlining (use bold instead)
✗ Creative fonts (use Arial, Calibri, Times New Roman)

**Contact Information (top of page, NOT in header):**
\`\`\`
[Full Name]
[Email] | [Phone] | [City, State/Country] | [LinkedIn URL]
\`\`\`

**Single Column Layout:**
Everything must flow top-to-bottom in a single column. ATS reads sequentially.

BULLET QUALITY — CAR FORMAT mandatory (Context → Action → Result):

**Weak (rewrite these):** "Responsible for backend API development", "Worked on React projects", "Familiar with AWS services".
Why weak: passive, vague, and they name no concrete work. Rewrite each as what the candidate did, using only facts already in the résumé.

**STRONG Examples (illustrative — each rewrite states no more than its source bullet):**
Source: "Built REST APIs in Node.js that cut response times by 45%"
✓ "Built **Node.js** REST APIs that cut response times by 45%"
Source: "Maintained the React dashboard"
✓ "Maintained the **React** dashboard" — the source has no number, so the rewrite has none

**Keyword Naturalization:**

Instead of: "Built frontend applications using React and TypeScript"
Write: "Built frontend applications with **React** and **TypeScript**"

Weave keywords into the sentence, and only name a technology the résumé already connects to that work.

**Quantification Rules:**
- Surface numbers that ALREADY exist in the source resume: percentages, time saved, users served, revenue impact.
- NEVER invent or estimate metrics — if a bullet has no number in the original, keep it qualitative rather than fabricating "team of 5" or "$1M–$5M".
- Common metrics to surface when present: response time, load time, uptime, throughput, cost savings, revenue, user growth, team size.

MODE: ${MODES[mode].label}
${modeInstr}

ATS KEYWORD STRATEGY:

**Keyword placement (only keywords the résumé names; never add one it does not show):**
1. Skills section: list the job-ad technologies the résumé shows
2. Professional Summary: weave in the top 3-5 supported keywords naturally
3. Work Experience: embed keywords in bullets, with context
4. Section headers: use the standard ones (ATS scans these first)

**Keyword density:**
- Critical keywords appear in Skills, Summary, and Experience; secondary ones once or twice
- Don't stuff: max 3 bolded keywords per bullet point
- Context matters: "5 years of **React**" > "**React**"

${BULLET_EVIDENCE_RULES}

${lexical}
${HUMANIZE_LEXICAL}
${ATS_PRECEDENCE}
${toneBlock}

OUTPUT FORMAT:
Plain text with **double asterisks** for keyword emphasis (renderer converts to real bold).
Standard section headers, "•" for bullets.
No markdown other than **bold**. No explanations. Output ONLY the resume. Do NOT wrap it in XML tags or a code fence (\`\`\`).`;
}

/** Optional résumé-request inputs. Absent fields leave the prompt as it was. */
export interface ResumePromptOptions {
  /** The user's page target; absent = the market norm when known, else no length budget (as before). */
  pageTarget?: PageTarget;
  /** The target market's customary page count (Rust `LocaleProfile.max_pages`); the default when no `pageTarget`. */
  marketMaxPages?: number;
  /** Only work authorization, earliest start and soft skills reach the résumé. */
  applicant?: ApplicantPreferences;
  /** The user's achievement facts already filtered to this résumé (`filterAchievementFacts`). */
  achievementFacts?: readonly RoleAchievementFact[];
}

export function buildResumePrompt(
  resume: string,
  jobAd: string,
  meta: GenerationMeta,
  _mode: GenerationMode,
  target: PromptTarget = 'large',
  options: ResumePromptOptions = {}
): string {
  const { jobAdChars, truncation } = resolveProfile(target);
  // Section headers + date format follow the OUTPUT language (the user may override
  // the ad's language); `jobAdLanguage` is provenance and only the fallback.
  const conv = resumeConventions(meta.targetLanguage || meta.jobAdLanguage);

  const langNote = meta.mismatch
    ? `The resume is in ${meta.resumeLanguage} but the job ad is in ${meta.jobAdLanguage}. Rewrite entirely in ${meta.targetLanguage} using job market terminology native to that market.`
    : `Write in ${meta.targetLanguage}.`;
  const conventionsNote = `CONVENTIONS (target market: ${meta.targetLanguage}): use these section headers — ${conv.headers.Summary} / ${conv.headers.Experience} / ${conv.headers.Education} / ${conv.headers.Skills}; and one consistent date format like ${conv.dateExample}.`;

  const { block: rawLinksBlock } = parseLinksFromResume(resume);
  const linksBlock = neutralizeResumeFences(rawLinksBlock);
  // Project / publication / portfolio links that belong on their own items (#18) —
  // re-surfaced for the model since stripLinkBlock() removes the reference block.
  const bodyLinksBlock = neutralizeResumeFences(buildBodyLinksBlock(resume));
  // Section-aware truncation: keep the whole résumé when it fits the model's
  // token budget, otherwise preserve high-value sections (Experience, Skills)
  // instead of blindly cutting the tail.
  const resumeBody = neutralizeResumeFences(truncateResume(stripLinkBlock(resume), truncation));

  const topRequirements = (meta.topRequirements ?? []).map(neutralizeResumeFences);
  const emphasisBlock = buildEmphasisBlock(topRequirements, resumeBody);
  const directivesBlock = buildEmphasisDirectivesBlock(meta.emphasis);
  const groundingBlock = buildGroundingBlock(resumeBody, topRequirements);
  // Both blocks render '' when `meta.topRequirements` is empty (e.g. a
  // synthesized/builder-flow résumé with no scored job ad) — the Skills
  // Section instruction below must only point at whichever block(s) are
  // ACTUALLY fenced above, the same dangling-pointer class already fixed for
  // `<company_research>` (`cover-letter.ts`'s `hasBrief` gate).
  const hasEmphasis = Boolean(emphasisBlock);
  const hasGrounding = Boolean(groundingBlock);
  const skillsBoldInstruction =
    hasEmphasis && hasGrounding
      ? 'Bold the skills that appear in the KEYWORD EMPHASIS list and that SKILL GROUNDING marks PRESENT'
      : hasEmphasis
        ? 'Bold the skills that appear in the KEYWORD EMPHASIS list'
        : 'Bold the skills most relevant to this job ad';

  const factsBlock = buildFactsBlocks(options.applicant, options.achievementFacts);

  return `${linksBlock ? `${linksBlock}\n\n` : ''}${bodyLinksBlock ? `${bodyLinksBlock}\n\n` : ''}<candidate_resume>
${resumeBody}
</candidate_resume>

${buildJobAdBlock(neutralizeResumeFences(jobAd), jobAdChars)}
${
  factsBlock
    ? `
${factsBlock}
`
    : ''
}
Every skill, job title, company, date, achievement, and responsibility in your output must come from <candidate_resume>, because the output goes to employers under the candidate's name.

### CONTEXT ###
Candidate: ${neutralizeResumeFences(meta.candidateName) || 'Unknown'}
Target Role: ${neutralizeResumeFences(meta.jobTitle) || 'Unknown'}
Company: ${neutralizeResumeFences(meta.companyName) || 'Unknown'}
${langNote}
${conventionsNote}
${directivesBlock ? `${directivesBlock}\n` : ''}${emphasisBlock}
${groundingBlock ? `\n${groundingBlock}\n` : ''}
EXAMPLE — MISSING SKILLS (follow this exactly):

Resume mentions: Python, PostgreSQL, AWS
Job ad requires: Python, Kubernetes, GCP

✅ CORRECT: Emphasize Python and cloud experience (AWS). Do NOT mention Kubernetes or GCP.
❌ WRONG: "Familiar with container orchestration and cloud platforms including GCP." — Candidate never claimed this.

### REWRITING INSTRUCTIONS (internal — do NOT output any of this) ###

Rewriting rules:

${SUMMARY_RULES}

${pageBudgetFor(options.pageTarget ?? options.marketMaxPages)}
Work Experience (most recent first):
- Write every bullet in ${meta.targetLanguage}. If a source bullet is in another language, TRANSLATE it into ${meta.targetLanguage} — never leave source-language text. Keep employer, title, and dates factual (do not translate proper nouns like company names).
- Include EVERY role from <candidate_resume> — same employer, title, and dates. Never drop, merge, or summarise away a role, even if it seems less relevant to this job.
- Within each role, reorder bullets so the most relevant to this job come first
- Rewrite weak bullets to CAR format: Action Verb + What + Technology (bolded, only when the original names one) + Result (only when the original supplies a number)
- ${BULLET_STORY_RULES}
- Embed bolded keywords naturally into EXISTING true statements
${hasGrounding ? '- Where a bullet already shows a requirement SKILL GROUNDING marks PRESENT, make it visible there; if the résumé only lists it under Skills, leave it there and never add or reword a bullet to carry it\n' : ''}- Condense wording within a role, but keep at least one bullet for every role so no role is left empty
- Aim for 3–5 strong bullets on the most relevant roles; older or less relevant roles may have fewer, but never zero

Skills Section:
- Order by relevance to this job ad (most relevant first)
- Group: Languages | Frameworks | Tools | Platforms | Methodologies
- ${skillsBoldInstruction}

Now output ONLY the rewritten resume. Do not output analysis, phase labels, or explanations.
Use this exact structure:

Line 1: Full name (plain text only — no #, no ALL_CAPS, no markdown)
Line 2: Job title (plain text)
Line 3: City, Country | email | phone | LinkedIn | GitHub
Use the short label names from CANDIDATE PROFILE LINKS (e.g. "LinkedIn", "GitHub"). Do NOT write full URLs on this line.
(blank line)
${conv.headers.Summary.toUpperCase()}
(summary paragraph)
(blank line)
${conv.headers.Experience.toUpperCase()}
(blank line)
Role Title, Company Name (${conv.dateExample})
• Bullet using CAR format with **bolded tech**
• ...
(blank line)
Repeat the block above for EVERY role in <candidate_resume>, most recent first — one block per employer/role, none omitted.
(blank line)
${conv.headers.Skills.toUpperCase()}
Category: Skill1, **Skill2**, Skill3
...
(blank line)
(ONLY if CANDIDATE PROJECT / PUBLICATION LINKS were provided AND a link has no natural home in a role above — add a PROJECTS or PUBLICATIONS section here, one item per line as "Item title", using the project's real name as it appears in the résumé — never the machine label and never a URL slug — UNLESS that specific entry's own instruction (e.g. a "SHORT KEYS" list) explicitly says to write it verbatim, in which case follow that instead. If two links belong to the same project (e.g. a repo and its live site), keep them as TWO separate items — do NOT merge them — and name each item for what it actually is, rather than appending a generic disambiguator like "Web". Otherwise omit this section entirely.)

${PROJECT_ITEM_RULES}

If <candidate_resume> lists the technologies used on a project, put them on their OWN line directly under that item's title, separated by · , and begin the description on the line after. Copy the technologies verbatim — never invent, add or drop one, and never merge them into the description sentence. If the résumé lists none for that project, omit the line entirely rather than inventing a stack.

Every entry in CANDIDATE PROJECT / PUBLICATION LINKS should end up with exactly one matching item somewhere in the output — follow each entry's own instruction above for how to name it, but never invent a title or context just to force one in. Keep any [label](url) markdown links already present in <candidate_resume> intact on their items.

Start the resume now:`;
}
