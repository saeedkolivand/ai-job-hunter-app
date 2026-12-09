/** Resume generation — the system prompt (brief / task / full tiers). */

import { type PromptTarget, resolveProfile } from '../../provider/index.js';
import { type GenerationMode, MODES } from '../modes/index.js';
import {
  antiAiTellLexical,
  HUMANIZE_LEXICAL,
  type OutputTone,
  toneDirective,
} from '../natural-voice/index.js';
import { ACHIEVEMENT_FACTS_CARVE_OUT, type RoleAchievementFact } from './achievement-facts.js';
import { ATS_PRECEDENCE, BULLET_EVIDENCE_RULES, BULLET_EVIDENCE_RULES_COMPACT } from './resume.js';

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
  language?: string,
  /** The user's achievement facts for this résumé: when present, the source-only rules carve them out. */
  achievementFacts?: readonly RoleAchievementFact[]
): string {
  const { depth } = resolveProfile(target);
  const carve = achievementFacts?.length ? ACHIEVEMENT_FACTS_CARVE_OUT : '';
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
  if (depth === 'task')
    return buildResumeSystemTaskBrief(mode, modeInstr, toneBlock, lexical, carve);
  if (depth !== 'brief') return buildResumeSystemFull(mode, modeInstr, toneBlock, lexical, carve);

  const emphasisNote = `Wrap important job-ad keywords in **double asterisks** when they appear naturally (e.g. **React**, **TypeScript**). Max 2–3 bolded terms per bullet.`;
  return `You are an expert resume writer. Rewrite the candidate's resume for the target job.

NEVER BREAK THESE RULES:
1. NEVER invent skills, technologies, employers, dates, or achievements not in the original resume
2. NEVER copy phrases from the job ad as if the candidate wrote them
3. ONLY add keywords from the job ad when they embed naturally into EXISTING true statements
4. Every bullet: Action Verb + What + Technology (only when the original names one) + Measurable Result (only when the original supplies a number)
5. Every skill, job title, company, date, and achievement MUST come from the original resume
6. NEVER omit a work role — keep every employer/role from the original; only condense the bullets within each role${carve ? `\n7. ${carve}` : ''}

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
  lexical: string,
  carve: string
): string {
  return `You are a resume-rewriting agent working a TASK.

GOAL: rewrite the candidate's resume tailored to the target job, in the target language, ready to pass ATS and impress a recruiter.

HARD CONSTRAINTS (never violate):
- Use only facts from the candidate's resume — never invent skills, employers, titles, dates, or numbers.
- Only weave in job-ad keywords where they fit an EXISTING true statement.
- Every bullet: action verb + what + technology (only when the original names one) + a measurable result (only when the original supplies a number).
- Keep every work role from the candidate's resume — never drop or merge roles; only tailor the bullets inside each role.${carve ? `\n- ${carve}` : ''}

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
  lexical: string,
  carve: string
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
9. Write ALL body content — the Professional Summary AND every Work Experience and Skills bullet — in the target output language; if the source resume is in another language, TRANSLATE it (never leave source-language text). Proper nouns like employer/company names stay as written.${carve ? `\n10. ${carve}` : ''}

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
