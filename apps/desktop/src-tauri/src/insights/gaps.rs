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
//! Cost shape: one keyword extraction per eligible application, each over a description the
//! store already clamped, further cut to [`MAX_GAP_AD_BYTES`] each, for at most
//! [`MAX_GAP_ADS`] applications (the most recent), so the aggregate holds at most
//! `MAX_GAP_ADS * MAX_GAP_AD_BYTES` bytes of text worth of distinct keywords, and one
//! résumé extraction per distinct (JD language, aligned) pair within a call. Below
//! [`MIN_GROUP_SAMPLE`] eligible applications nothing is extracted at all. Counts are keyed by
//! the readable keyword so one word is one entry whatever language each ad was stemmed in.
//!
//! Job descriptions are attacker-controlled (scraped or synced text) and the keywords
//! reach agents in the reply: a keyword over [`MAX_GAP_KEYWORD_BYTES`] is dropped (not
//! truncated, so it cannot merge with a real one) and the list is capped at [`MAX_SKILL_GAPS`].

use std::collections::{HashMap, HashSet};

use serde::Serialize;

use super::{
    classify, effective_status, ever_reached_positive, Outcome, MAX_GAP_ADS, MAX_GAP_AD_BYTES,
    MAX_GAP_KEYWORD_BYTES, MAX_SKILL_GAPS, MIN_GAP_ADS, MIN_GROUP_SAMPLE,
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

/// Descriptions of the applications whose outcome the Insights groups call a rejection or a
/// ghosting: `classify` over the status the user stands behind (`effective_status`) and the
/// real `ever_reached_positive`, so `rejected` / `ghosted` / `applied` past the no-reply
/// window count, while an application that reached screening or later does not (its résumé
/// passed screening; keyword gaps are not why it ended). A rejection resting only on an
/// unreviewed email suggestion falls back to the trusted status, status history that could
/// not be read excludes the application, and a blank description leaves nothing to compare.
///
/// At most [`MAX_GAP_ADS`] are returned, the most recently applied first, so the extraction
/// cost below is bounded however many applications the user has.
pub fn eligible_descriptions<'a, 'h>(
    apps: &'a [Application],
    events_of: impl Fn(&str) -> Option<&'h [StatusEvent]>,
    now: u64,
) -> Vec<&'a str> {
    // Cheapest checks first: the status, then the history lookup, then the description scan.
    let mut eligible: Vec<(u64, &Application)> = apps
        .iter()
        .filter(|a| {
            !matches!(
                a.status,
                ApplicationStatus::Saved | ApplicationStatus::Withdrawn
            )
        })
        .filter_map(|a| {
            let history = events_of(&a.id)?;
            let status = effective_status(a.status, history);
            let applied_at = a.applied_at.unwrap_or(a.created_at);
            let outcome = classify(
                status,
                ever_reached_positive(status, history),
                applied_at,
                now,
            );
            matches!(outcome, Some(Outcome::Rejected | Outcome::NoReply)).then_some((applied_at, a))
        })
        .filter(|(_, a)| !description_is_blank(Some(&a.job_description)))
        .collect();
    eligible.sort_by_key(|(applied_at, _)| std::cmp::Reverse(*applied_at));
    eligible.truncate(MAX_GAP_ADS);
    eligible
        .into_iter()
        .map(|(_, a)| clamp_ad(&a.job_description))
        .collect()
}

/// A character the keyword tokenizer keeps inside a token (`documents::keywords`).
fn is_word_char(c: char) -> bool {
    c.is_alphanumeric() || matches!(c, '+' | '#' | '/')
}

/// The first [`MAX_GAP_AD_BYTES`] of `ad`, cut on a char boundary. Descriptions are
/// attacker-controlled: without it one ad of distinct tokens would put every token in the
/// aggregate map before the minimum-count filter. A cut that lands inside a word drops that
/// trailing partial word (`Kuber` from `Kubernetes` would surface as a fake keyword).
fn clamp_ad(ad: &str) -> &str {
    if ad.len() <= MAX_GAP_AD_BYTES {
        return ad;
    }
    let mut end = MAX_GAP_AD_BYTES;
    while !ad.is_char_boundary(end) {
        end -= 1;
    }
    let cut = &ad[..end];
    if ad[end..].chars().next().is_some_and(is_word_char) {
        return cut.trim_end_matches(is_word_char);
    }
    cut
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
    // Identity the comparison used (aligned flag, stem or raw token) -> ads missing it, with
    // how often each readable form of it appeared. Counting by identity keeps `developer` and
    // `developers` (one stem) together; the labels are merged afterwards so a word from ads
    // in different languages (stem vs raw token) still lands under one keyword.
    let mut missing: HashMap<(bool, String), (u32, HashMap<String, u32>)> = HashMap::new();
    for jd in descriptions {
        let stemmer = make_stemmer(jd);
        let aligned = languages_align(jd, resume.locale);
        // One extraction per ad: the display map's keys are exactly `keywords(jd)` (see
        // `display_forms`), so the aligned side needs no second pass.
        let (display, job_kw): (HashMap<String, String>, HashSet<String>) = if aligned {
            let display = display_forms(jd, &stemmer);
            let stems = display.keys().cloned().collect();
            (display, stems)
        } else {
            (HashMap::new(), keywords_normalized(jd))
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
        // `job_kw` is a set, so an ad counts once per identity.
        for stem in job_kw.difference(resume_kw) {
            let readable = display.get(stem).unwrap_or(stem);
            if readable.len() > MAX_GAP_KEYWORD_BYTES {
                continue;
            }
            let (count, labels) = missing.entry((aligned, stem.clone())).or_default();
            *count += 1;
            *labels.entry(readable.clone()).or_insert(0) += 1;
        }
    }
    // One stable label per identity (most frequent form, ties alphabetical), then identities
    // sharing a label are summed.
    let mut by_label: HashMap<String, u32> = HashMap::new();
    for (count, labels) in missing.into_values() {
        let label = labels
            .into_iter()
            .max_by(|a, b| a.1.cmp(&b.1).then_with(|| b.0.cmp(&a.0)))
            .map(|(label, _)| label);
        if let Some(label) = label {
            *by_label.entry(label).or_insert(0) += count;
        }
    }

    let mut gaps: Vec<SkillGap> = by_label
        .into_iter()
        .filter(|(_, count)| *count >= MIN_GAP_ADS)
        .map(|(keyword, count)| SkillGap { keyword, count })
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
