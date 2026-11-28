//! Skill gaps: the keywords that recur in the ads of the user's rejected or ghosted
//! applications and are missing from their default résumé. Pure: the descriptions and the
//! résumé arrive as parameters, the caller owns the store reads.
//!
//! The keyword math is the Jobs-page ATS kernel (`documents::keywords`): the JD picks the
//! stemmer, both sides are stemmed with it when the JD and résumé languages align and both
//! stay normalized-only when they do not (`languages_align`, the single decision).
//! `keyword_coverage` is deliberately NOT used: it truncates its gap list to 15
//! alphabetically, which would bias an aggregate toward early-alphabet keywords.
//!
//! Cost shape: one keyword extraction (plus one display map) per eligible application, each
//! over a description the store already clamped, and one résumé extraction per distinct
//! (JD language, aligned) pair within a call. Below [`MIN_GROUP_SAMPLE`] eligible
//! applications nothing is extracted at all.
//!
//! Job descriptions are attacker-controlled (scraped or synced text) and the keywords
//! reach agents in the reply: a keyword over [`MAX_GAP_KEYWORD_BYTES`] is dropped (not
//! truncated, so it cannot merge with a real one) and the list is capped at [`MAX_SKILL_GAPS`].

use std::collections::{HashMap, HashSet};

use serde::Serialize;

use super::{
    classify, effective_status, Outcome, MAX_GAP_KEYWORD_BYTES, MAX_SKILL_GAPS, MIN_GAP_ADS,
    MIN_GROUP_SAMPLE,
};
use crate::applications::{Application, ApplicationStatus, StatusEvent};
use crate::documents::keywords::{
    description_is_blank, detect_locale_tag, display_forms, keywords, keywords_normalized,
    languages_align, make_stemmer,
};

/// A keyword and how many of the considered ads contain it while the résumé lacks it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SkillGap {
    pub keyword: String,
    pub count: u32,
}

/// The skill-gap section of the report.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SkillGaps {
    /// Rejected or ghosted applications with a stored description that were compared;
    /// `0` when there is no résumé to compare against.
    pub sample: u32,
    /// No default résumé (or one with no text): nothing could be compared.
    pub resume_missing: bool,
    /// `sample` reached [`MIN_GROUP_SAMPLE`], so an empty `gaps` means no recurring gap rather
    /// than too little data.
    pub enough_data: bool,
    /// Empty below [`MIN_GROUP_SAMPLE`] applications; otherwise most frequent first, then
    /// keyword ascending.
    pub gaps: Vec<SkillGap>,
}

/// The default résumé as the gap math reads it.
pub struct GapResume<'a> {
    pub text: &'a str,
    /// Its locale (`"en"` for a locale-less document, as the Jobs page treats it).
    pub locale: &'a str,
}

/// Descriptions of the applications whose outcome is a rejection or a ghosting, the same
/// way the outcome grouping reads it (`classify`): the status the user stands behind
/// (`effective_status`) is `rejected` or `ghosted`, or `applied` past the no-reply window.
/// Status history that could not be read excludes the application, and a blank description
/// leaves nothing to compare. The `ever reached a positive stage` rule is not applied: an
/// interview followed by a rejection is still a rejected application.
pub fn eligible_descriptions(
    apps: &[Application],
    events_of: impl Fn(&str) -> Option<Vec<StatusEvent>>,
    now: u64,
) -> Vec<&str> {
    apps.iter()
        .filter(|a| {
            !matches!(
                a.status,
                ApplicationStatus::Saved | ApplicationStatus::Withdrawn
            )
        })
        .filter(|a| !description_is_blank(Some(&a.job_description)))
        .filter(|a| {
            events_of(&a.id).is_some_and(|history| {
                let status = effective_status(a.status, &history);
                let applied_at = a.applied_at.unwrap_or(a.created_at);
                matches!(
                    classify(status, false, applied_at, now),
                    Some(Outcome::Rejected | Outcome::NoReply)
                )
            })
        })
        .map(|a| a.job_description.as_str())
        .collect()
}

/// The skill gaps of `resume` over `descriptions` (see the module doc).
pub fn skill_gaps(descriptions: &[&str], resume: Option<GapResume<'_>>) -> SkillGaps {
    let Some(resume) = resume.filter(|r| !r.text.trim().is_empty()) else {
        return SkillGaps {
            resume_missing: true,
            ..SkillGaps::default()
        };
    };
    let sample = u32::try_from(descriptions.len()).unwrap_or(u32::MAX);
    if sample < MIN_GROUP_SAMPLE {
        return SkillGaps {
            sample,
            ..SkillGaps::default()
        };
    }

    let mut resume_by_lang: HashMap<(&'static str, bool), HashSet<String>> = HashMap::new();
    // stem -> (ads missing it, readable form); the smallest readable form wins a tie so
    // the output never depends on iteration order.
    let mut missing: HashMap<String, (u32, String)> = HashMap::new();
    for jd in descriptions {
        let stemmer = make_stemmer(jd);
        let aligned = languages_align(jd, resume.locale);
        let (job_kw, display) = if aligned {
            (keywords(jd, &stemmer), display_forms(jd, &stemmer))
        } else {
            (keywords_normalized(jd), HashMap::new())
        };
        let resume_kw = resume_by_lang
            .entry((detect_locale_tag(jd), aligned))
            .or_insert_with(|| {
                if aligned {
                    keywords(resume.text, &stemmer)
                } else {
                    keywords_normalized(resume.text)
                }
            });
        for stem in job_kw.difference(resume_kw) {
            let readable = display.get(stem).unwrap_or(stem);
            if readable.len() > MAX_GAP_KEYWORD_BYTES {
                continue;
            }
            let slot = missing
                .entry(stem.clone())
                .or_insert_with(|| (0, readable.clone()));
            slot.0 += 1;
            if *readable < slot.1 {
                slot.1.clone_from(readable);
            }
        }
    }

    let mut gaps: Vec<SkillGap> = missing
        .into_values()
        .filter(|(count, _)| *count >= MIN_GAP_ADS)
        .map(|(count, keyword)| SkillGap { keyword, count })
        .collect();
    gaps.sort_by(|a, b| {
        b.count
            .cmp(&a.count)
            .then_with(|| a.keyword.cmp(&b.keyword))
    });
    gaps.truncate(MAX_SKILL_GAPS);
    SkillGaps {
        sample,
        resume_missing: false,
        enough_data: true,
        gaps,
    }
}
