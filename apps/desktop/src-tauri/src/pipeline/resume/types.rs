//! The stage artifacts of the résumé pipeline — the typed values the model is
//! asked for, and the shapes it is shown.
//!
//! **Every type here is FLAT and every field is `#[serde(default)]`.** Both are
//! load-bearing, for opposite reasons:
//!
//! * *Flat* (no `$defs`, at most ONE level of nesting — an array of plain
//!   objects) because the 2026 measurements on small local models put nested
//!   `$defs` schemas at ~68% non-compliance. Every provider's constrained
//!   decoder handles a flat schema; only some handle a referenced one, and the
//!   ones that don't are exactly the ones this app runs offline.
//! * *Defaulted* because a missing key must degrade to an empty value rather
//!   than failing the whole parse — a model that omits `must_have` has still
//!   answered the question. The safety net for the OPPOSITE failure (a
//!   truncated response deserializing cleanly into an all-empty struct) is not
//!   here: it is [`Completer::complete_json`](crate::pipeline::Completer::complete_json),
//!   which hard-errors rather than persisting a partial parse, plus each
//!   stage's own emptiness check.
//!
//! Each type also carries a FILLED example ([`JobAnalysis::EXAMPLE`], …) used as
//! the `schema_hint`, and a flat JSON Schema for the providers with native
//! constrained decoding. The example's values are placeholders — the shared
//! `JSON_EXAMPLE_DIRECTIVE` tells the model so.

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use crate::ipc_contracts::events::{is_pipeline_section_key, PIPELINE_SECTION_EXPERIENCE_PREFIX};

/// What the posting is actually asking for. **Presentation metadata only.**
///
/// This never enters match scoring: `score_one`/`MATCH_FORMULA_VERSION` read
/// the posting text through `documents::keywords`, and a model-derived
/// requirement list feeding a number the user reads as objective is exactly the
/// core-rule violation this pipeline exists to prevent. Pinned by
/// `job_analysis_never_reaches_match_scoring`.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct JobAnalysis {
    pub role_title: String,
    pub seniority: String,
    /// The language the posting is written in, as a 2-letter code. Advisory:
    /// the run's target language comes from the request, and
    /// `validate::content` decides language questions through
    /// `languages_align`.
    pub language: String,
    pub must_have: Vec<String>,
    pub nice_to_have: Vec<String>,
    pub responsibilities: Vec<String>,
    pub domain_keywords: Vec<String>,
    /// Spoken languages the posting asks for (#1682). `None` = the model did not
    /// answer (an older cached analysis, or it skipped the key): the ingest-time
    /// detector stands. `Some(vec![])` is a real answer, "none required", and
    /// replaces a detector false positive. Persisted per job by the run command,
    /// not used for match scoring.
    #[serde(deserialize_with = "crate::language_req::lenient_list")]
    pub languages: Option<Vec<crate::language_req::LanguageRequirement>>,
}

impl JobAnalysis {
    pub const EXAMPLE: &'static str = r#"{
  "roleTitle": "Senior Backend Engineer",
  "seniority": "senior",
  "language": "en",
  "mustHave": ["Go", "Kubernetes", "distributed systems"],
  "niceToHave": ["Terraform", "gRPC"],
  "responsibilities": ["Own the payments service end to end"],
  "domainKeywords": ["payments", "PCI"],
  "languages": []
}"#;

    pub fn schema() -> Value {
        json!({
            "type": "object",
            "properties": {
                "roleTitle": { "type": "string" },
                "seniority": { "type": "string" },
                "language": { "type": "string" },
                "mustHave": { "type": "array", "items": { "type": "string" } },
                "niceToHave": { "type": "array", "items": { "type": "string" } },
                "responsibilities": { "type": "array", "items": { "type": "string" } },
                "domainKeywords": { "type": "array", "items": { "type": "string" } },
                "languages": crate::language_req::LanguageRequirement::list_schema(),
            },
        })
    }

    /// Whether the model answered at all. A structurally-valid but empty
    /// analysis is a failed stage, not a posting with no requirements.
    pub fn is_empty(&self) -> bool {
        self.role_title.trim().is_empty()
            && self.must_have.is_empty()
            && self.nice_to_have.is_empty()
            && self.responsibilities.is_empty()
    }

    /// The quality floor (#1382, #1392): a non-trivial posting always states
    /// what it asks for, so an analysis with no `mustHave` is the low-effort
    /// degradation, even when `responsibilities` survived (downstream match and
    /// strategy key off the must-haves). A near-empty ad is exempt: it can
    /// legitimately yield nothing.
    pub fn below_floor(&self, job_ad: &str) -> bool {
        job_ad.trim().chars().count() >= MIN_FLOOR_AD_CHARS && self.must_have.is_empty()
    }

    /// How much was extracted — only used to keep the better of two floor misses.
    pub fn richness(&self) -> usize {
        self.must_have.len() + self.nice_to_have.len() + self.responsibilities.len()
    }
}

/// Shortest posting the analysis floor is enforced on. The probe's 230-char ad
/// still produced requirements; 200 leaves headroom without exempting real ads.
const MIN_FLOOR_AD_CHARS: usize = 200;

/// Whether the source résumé evidences one requirement.
///
/// **Decided by Rust, never by the model.** The model ranks and quotes; the
/// status is overwritten from the `documents::keywords` kernel — the same
/// tokenizer, stemmer and `SYNONYMS` the match score uses — so the pipeline's
/// coverage claim and the score the user already sees cannot disagree. A model
/// that calls a missing skill "covered" is the single most damaging thing this
/// artifact could carry.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum EvidenceStatus {
    /// Every token of the requirement is present in the source résumé.
    Covered,
    /// Some tokens are present.
    Partial,
    /// None are.
    #[default]
    Missing,
}

impl EvidenceStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Covered => "covered",
            Self::Partial => "partial",
            Self::Missing => "missing",
        }
    }
}

/// One requirement, and what the candidate's OWN résumé says about it.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct EvidenceItem {
    pub requirement: String,
    /// Decided by the kernel against the whole source résumé — see
    /// [`EvidenceStatus`].
    pub status: EvidenceStatus,
    /// The single best-supporting résumé line, selected deterministically by
    /// `stages::match_evidence` — verbatim by construction, empty when no line
    /// supports the requirement.
    pub source_quote: String,
    /// The role the quote line sits under, or empty for a project line.
    pub source_company: String,
    /// 0–3, derived by `stages::match_evidence`: 3 = the quote covers every
    /// requirement token and carries an ASCII digit, 2 = full coverage without
    /// one, 1 = partial coverage, 0 = no quote. Advisory only.
    pub strength: u8,
}

/// The evidence artifact: one flat list, deliberately not a map keyed by
/// requirement (a JSON object with model-chosen KEYS is the shape small models
/// get wrong most often, and it cannot be schema'd flatly).
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct EvidenceMap {
    pub items: Vec<EvidenceItem>,
}

/// How ONE employment entry should be presented. The model is asked for
/// `company`/`angle`/`emphasis` only (the example and schema below); the other
/// fields are program-owned and exist for the draft. The identity fields
/// (`company`/`title`/`dates`) are SEEDED verbatim from the parsed source
/// résumé before the model ever sees them, and re-seeded after parsing — the
/// model may reorder and emphasize, never rename an employer or move a date.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct CompanyPlan {
    pub company: String,
    pub title: String,
    pub dates: String,
    /// The angle this role should be told from, for this posting.
    pub angle: String,
    /// Which of the posting's requirements this role should evidence.
    pub emphasis: Vec<String>,
    /// `true` for the ONE condensed "earlier roles" group that carries every
    /// role past the per-company cap. Never dropped, only condensed.
    pub condensed: bool,
}

/// One labelled skills cluster (`"Languages"`, `"Infrastructure"`).
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct SkillGroup {
    pub label: String,
    pub skills: Vec<String>,
}

/// The plan the draft is written against.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct ResumeStrategy {
    pub headline_angle: String,
    pub summary_focus: Vec<String>,
    pub per_company: Vec<CompanyPlan>,
    pub skills_groups: Vec<SkillGroup>,
}

impl ResumeStrategy {
    /// The quality floor (#1382): a strategy with no headline angle, no summary
    /// focus and no per-company angle or emphasis said nothing at all. Used on
    /// the model's raw answer (to decide the retry) and on the reseeded,
    /// stored form (to decide caching and the cache-read filter).
    pub fn below_floor(&self) -> bool {
        self.headline_angle.trim().is_empty()
            && self.summary_focus.is_empty()
            && self
                .per_company
                .iter()
                .all(|p| p.angle.trim().is_empty() && p.emphasis.is_empty())
    }

    /// How much was said — only used to keep the better of two floor misses.
    pub fn richness(&self) -> usize {
        usize::from(!self.headline_angle.trim().is_empty())
            + self.summary_focus.len()
            + self
                .per_company
                .iter()
                .map(|p| usize::from(!p.angle.trim().is_empty()) + p.emphasis.len())
                .sum::<usize>()
    }

    pub const EXAMPLE: &'static str = r#"{
  "headlineAngle": "Payments-platform engineer who ships reliability work",
  "summaryFocus": ["distributed systems", "payments domain"],
  "perCompany": [
    {
      "company": "Acme Payments",
      "angle": "Lead the reliability story with the migration numbers",
      "emphasis": ["Kubernetes", "Go"]
    }
  ],
  "skillsGroups": [{ "label": "Languages", "skills": ["Go", "Rust"] }]
}"#;

    pub fn schema() -> Value {
        json!({
            "type": "object",
            "properties": {
                "headlineAngle": { "type": "string" },
                "summaryFocus": { "type": "array", "items": { "type": "string" } },
                "perCompany": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "company": { "type": "string" },
                            "angle": { "type": "string" },
                            "emphasis": { "type": "array", "items": { "type": "string" } },
                        },
                    },
                },
                "skillsGroups": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "label": { "type": "string" },
                            "skills": { "type": "array", "items": { "type": "string" } },
                        },
                    },
                },
            },
        })
    }
}

/// Which résumé section a section-wise operation addresses.
///
/// **There is no `Header` variant, by design.** The contact header is owned by
/// the editor at export time (ADR-0021), so "regenerate the header" is not a
/// request this pipeline can express — the type system refuses it rather than a
/// runtime branch that someone can later forget. [`SectionKey::from_wire`]
/// therefore errs on `"header"` like any other unknown token, which is
/// test-pinned.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SectionKey {
    Summary,
    Skills,
    /// One employment entry, by its 0-based index in the source résumé.
    Experience(u8),
    Projects,
    Education,
}

impl SectionKey {
    /// Parse the wire form of a `pipeline:stage` `sectionKey`.
    ///
    /// The grammar check is the GENERATED [`is_pipeline_section_key`] — the
    /// Rust twin of the TS guard, emitted by `pnpm gen:ipc` from the same
    /// source — so the boundary this rejects at and the vocabulary the renderer
    /// types against cannot drift. Running it FIRST also means the length bound
    /// and the canonical-decimal rule (`experience:01` is not a second spelling
    /// of `experience:1`) apply before anything else is done with the value.
    pub fn from_wire(value: &str) -> Option<Self> {
        if !is_pipeline_section_key(value) {
            return None;
        }
        match value {
            "summary" => Some(Self::Summary),
            "skills" => Some(Self::Skills),
            "projects" => Some(Self::Projects),
            "education" => Some(Self::Education),
            _ => value
                .strip_prefix(PIPELINE_SECTION_EXPERIENCE_PREFIX)
                .and_then(|index| index.parse::<u8>().ok())
                .map(Self::Experience),
        }
    }

    /// The wire form — round-trips through [`Self::from_wire`].
    pub fn to_wire(self) -> String {
        match self {
            Self::Summary => "summary".to_string(),
            Self::Skills => "skills".to_string(),
            Self::Projects => "projects".to_string(),
            Self::Education => "education".to_string(),
            Self::Experience(index) => format!("{PIPELINE_SECTION_EXPERIENCE_PREFIX}{index}"),
        }
    }
}

// The user-supplied inputs of the `draft` stage that the source résumé cannot
// answer: the page target and the applicant facts the summary's closing line
// may state. Cleaned HERE, once, so the prompt builders never see raw text.
//
// Mirrors `packages/prompts/src/generate/resume/resume-rules.ts`
// (`buildResumeFactsBlock`'s `cleanFact` and caps): serde enforces none of the
// wire schema's limits, and these strings land in a prompt.

/// Longest work-authorization / earliest-start text, in chars.
const FACT_MAX_CHARS: usize = 200;
/// Longest single soft skill, in chars.
const SOFT_SKILL_MAX_CHARS: usize = 60;
/// Most soft skills kept.
const MAX_SOFT_SKILLS: usize = 8;

/// Cleaned résumé facts. `Default` is the "old request" shape: nothing set,
/// nothing added to the prompt.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct ResumeFacts {
    /// The user's page target (1 or 2); `None` = the market's `max_pages`.
    pub page_target: Option<u8>,
    pub work_authorization: String,
    pub earliest_start: String,
    pub soft_skills: Vec<String>,
    /// The user's achievement facts for the roles this résumé holds, cleaned
    /// (`RoleFact::new`); empty = no block in any prompt.
    pub achievements: Vec<RoleFact>,
}

/// One achievement fact as the prompts see it: a result the user supplied for
/// ONE role. Mirrors `buildAchievementFactsBlock`'s caps (`achievement-facts.ts`).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RoleFact {
    pub company: String,
    pub title: String,
    pub text: String,
}

const ACHIEVEMENT_COMPANY_MAX_CHARS: usize = 120;
const ACHIEVEMENT_TITLE_MAX_CHARS: usize = 120;
const ACHIEVEMENT_TEXT_MAX_CHARS: usize = 300;

/// One line (whitespace collapsed, U+2028/2029 included), capped in chars. Angle
/// brackets stay ("p95 <50ms"): the prompt's `fenced` neutralizes fence tags.
fn clean_line(text: &str, max: usize) -> String {
    text.split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .chars()
        .take(max)
        .collect()
}

impl RoleFact {
    /// `None` when the company or the result is empty after cleaning.
    pub fn new(company: &str, title: &str, text: &str) -> Option<Self> {
        let fact = Self {
            company: clean_line(company, ACHIEVEMENT_COMPANY_MAX_CHARS),
            title: clean_line(title, ACHIEVEMENT_TITLE_MAX_CHARS),
            text: clean_line(text, ACHIEVEMENT_TEXT_MAX_CHARS),
        };
        (!fact.company.is_empty() && !fact.text.is_empty()).then_some(fact)
    }
}

/// One line, no angle brackets (a fence tag cannot be forged from it), capped.
fn clean(text: &str, max: usize) -> String {
    let flat: String = text
        .chars()
        .take(max * 4)
        .filter(|c| {
            !matches!(
                c,
                '<' | '>' | '\u{FF1C}' | '\u{FF1E}' | '\u{FE64}' | '\u{FE65}'
            )
        })
        .collect();
    flat.split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .chars()
        .take(max)
        .collect::<String>()
        .trim()
        .to_string()
}

impl ResumeFacts {
    /// Build from the request's optional wire fields. An out-of-range page
    /// target is dropped (market default), never clamped into a different one.
    pub fn from_wire(
        page_target: Option<u32>,
        work_authorization: Option<&str>,
        earliest_start: Option<&str>,
        soft_skills: Option<&[String]>,
    ) -> Self {
        Self {
            page_target: page_target.filter(|p| matches!(p, 1 | 2)).map(|p| p as u8),
            work_authorization: clean(work_authorization.unwrap_or_default(), FACT_MAX_CHARS),
            earliest_start: clean(earliest_start.unwrap_or_default(), FACT_MAX_CHARS),
            soft_skills: soft_skills
                .unwrap_or_default()
                .iter()
                .map(|s| clean(s, SOFT_SKILL_MAX_CHARS))
                .filter(|s| !s.is_empty())
                .take(MAX_SOFT_SKILLS)
                .collect(),
            achievements: Vec::new(),
        }
    }

    /// The same facts with the user's achievement facts for this résumé attached.
    pub fn with_achievements(mut self, achievements: Vec<RoleFact>) -> Self {
        self.achievements = achievements;
        self
    }

    /// The source résumé with each fact added as a bullet of ITS role block, for
    /// the factual validators ONLY (a number a bullet takes from a fact is
    /// grounded, not fabricated); never fed to a prompt. See
    /// `achievement_facts::ground_source`; mirrored by `groundedSource` in TS.
    pub fn grounded_source(&self, source: &str) -> String {
        let pairs: Vec<(&str, &str, &str)> = self
            .achievements
            .iter()
            .map(|f| (f.company.as_str(), f.title.as_str(), f.text.as_str()))
            .collect();
        crate::achievement_facts::ground_source(source, &pairs)
    }
}
