//! Tiered, frequency-weighted keyword coverage (issue #1650) — the ONE coverage entry point the
//! Jobs page / Score tab (`commands::match_resume::score_one`) and the headless Autopilot ranker
//! ([`super::coverage_score`]) both call.
//!
//! A job keyword is a **unit**: a skill phrase of up to [`MAX_SKILL_WORDS`] tokens or a single
//! token. Each unit has a [`SkillTier`] and a repeat count, and weighs
//! `tier.weight() × repeat_factor(count)`. Coverage is the weighted share of units the résumé has;
//! gaps come out hard skills first, then soft, then other, most-repeated first.
//!
//! **Languages without a lexicon** (anything but English and German) keep the flat, unweighted
//! [`keyword_coverage`] over plain tokens — no tier, no relevance claim, alphabetical gaps (the
//! rule `documents::evidence::extract` states at length).

use std::cmp::Reverse;
use std::collections::{HashMap, HashSet};

use rust_stemmers::{Algorithm, Stemmer};

use super::language::{language_profile, lexicon_language, stopwords_for_lang};
use super::skills::{lexicon_for, repeat_factor, stem_token, Lexicon, SkillTier, MAX_SKILL_WORDS};
use super::{
    apply_stemmer, display_forms, keyword_coverage, keywords, keywords_normalized,
    normalize_list_with_stopwords, readable_gaps,
};

/// The gap list is capped like [`keyword_coverage`]'s.
const MAX_GAPS: usize = 15;

/// What [`tiered_coverage`] reports.
pub struct TieredCoverage {
    /// 0–100, rounded.
    pub ats: f64,
    /// Missing keywords in readable form, most important first, at most [`MAX_GAPS`].
    pub gaps: Vec<String>,
    /// How many job keywords (units) the posting yielded.
    pub keyword_count: usize,
}

/// One job keyword: how often the ad states it and how to show it.
struct Unit {
    tier: SkillTier,
    count: usize,
    display: String,
}

impl Unit {
    fn weight(&self) -> f64 {
        self.tier.weight() * repeat_factor(self.count)
    }
}

/// Segment the ad's token stream into units, longest skill phrase first (the résumé needs no
/// segmentation of its own: see `covered` in [`tiered_coverage`]). When `phrases` is false
/// (the résumé is in another language, so both sides stay unstemmed) every token is its own unit
/// and keyed by its raw form; otherwise a unit is keyed by its stems, like the résumé side.
fn job_units(
    tokens: &[String],
    stems: &[String],
    lex: &Lexicon,
    phrases: bool,
) -> HashMap<String, Unit> {
    let mut units: HashMap<String, Unit> = HashMap::new();
    let max = if phrases { MAX_SKILL_WORDS } else { 1 };
    let mut i = 0;
    while i < tokens.len() {
        let hit = (1..=max.min(tokens.len() - i)).rev().find_map(|n| {
            let key = stems[i..i + n].join(" ");
            lex.tier(&key).map(|tier| (n, tier))
        });
        let (n, tier) = hit.unwrap_or((1, SkillTier::Other));
        let (key, display) = if phrases {
            (stems[i..i + n].join(" "), tokens[i..i + n].join(" "))
        } else {
            (tokens[i].clone(), tokens[i].clone())
        };
        let unit = units.entry(key).or_insert(Unit {
            tier,
            count: 0,
            display: display.clone(),
        });
        unit.count += 1;
        // Two tokens sharing a stem: the alphabetically first spelling is the stable display form.
        unit.display = unit.display.clone().min(display);
        i += n;
    }
    units
}

/// The résumé's single-token set: the cached normalized tokens when the caller has them, else live
/// extraction; stemmed iff `aligned` — the JD side is treated identically, so the sets intersect.
fn resume_tokens(
    resume_text: &str,
    cached: Option<&[String]>,
    stemmer: &Stemmer,
    aligned: bool,
    job_stopwords: Option<&[&str]>,
) -> HashSet<String> {
    // ONE stopword policy for both sides: when the job side chose its list (the lexicon path), a
    // live-extracted résumé is filtered with that same list, not with its own, ungated detection
    // (identical text must not score below 100).
    if let (None, true, Some(sw)) = (cached, aligned, job_stopwords) {
        let tokens = normalize_list_with_stopwords(resume_text, sw)
            .into_iter()
            .collect();
        return apply_stemmer(tokens, stemmer);
    }
    match (cached, aligned) {
        (Some(tokens), true) => apply_stemmer(tokens.iter().cloned().collect(), stemmer),
        (Some(tokens), false) => tokens.iter().cloned().collect(),
        (None, true) => keywords(resume_text, stemmer),
        (None, false) => keywords_normalized(resume_text),
    }
}

/// Keyword coverage of a job ad by a résumé, tier- and repeat-weighted where a lexicon exists.
///
/// `aligned` is [`super::languages_align`]'s verdict (both sides stemmed with the JD stemmer, or
/// both left unstemmed). `cached_resume_tokens` is the résumé's persisted normalized token set;
/// `None` extracts live from `resume_text`. Returns `None` when the ad has no extractable keyword
/// (sparse posting) — distinct from a genuine 0 %.
pub fn tiered_coverage(
    job_text: &str,
    resume_text: &str,
    cached_resume_tokens: Option<&[String]>,
    aligned: bool,
) -> Option<TieredCoverage> {
    // With a lexicon the stemmer is the LEXICON language's: an ad whose language detection is
    // unsure (a terse one) must not stem with, say, the French algorithm while the lexicon was
    // stemmed with the English one — every lookup would silently miss.
    let lang = lexicon_language(job_text);
    let (algorithm, stopwords) = match lang {
        Some("de") => (Algorithm::German, stopwords_for_lang("de")),
        Some(_) => (Algorithm::English, stopwords_for_lang("en")),
        None => language_profile(job_text),
    };
    let stemmer = Stemmer::create(algorithm);
    let lex = lang.and_then(lexicon_for);
    let resume = resume_tokens(
        resume_text,
        cached_resume_tokens,
        &stemmer,
        aligned,
        lex.map(|_| stopwords),
    );

    let Some(lex) = lex else {
        // No lexicon for this language: the flat kernel, unchanged.
        let job = if aligned {
            keywords(job_text, &stemmer)
        } else {
            keywords_normalized(job_text)
        };
        let (ats, gap_stems) = keyword_coverage(&job, &resume)?;
        return Some(TieredCoverage {
            ats,
            gaps: readable_gaps(&gap_stems, &display_forms(job_text, &stemmer)),
            keyword_count: job.len(),
        });
    };

    let tokens = normalize_list_with_stopwords(job_text, stopwords);
    let stems: Vec<String> = tokens.iter().map(|t| stem_token(t, &stemmer)).collect();
    let units = job_units(&tokens, &stems, lex, aligned);
    if units.is_empty() {
        return None;
    }
    // A phrase is covered by the phrase itself OR by all of its words: the segmentation joins
    // tokens across dropped stopwords and short words ("design AND run production" → "design
    // production"), so demanding the exact adjacency from the résumé would invent gaps.
    let covered = |key: &str| resume.contains(key) || key.split(' ').all(|w| resume.contains(w));

    // Sorted by key so the float sum is order-independent of the HashMap.
    let mut ordered: Vec<(&String, &Unit)> = units.iter().collect();
    ordered.sort_by(|a, b| a.0.cmp(b.0));
    // `fold(0.0, …)`, not `sum()`: an empty `f64::sum` is -0.0, which would serialize as "-0".
    let total = ordered.iter().fold(0.0, |acc, (_, u)| acc + u.weight());
    let matched = ordered
        .iter()
        .filter(|(k, _)| covered(k))
        .fold(0.0, |acc, (_, u)| acc + u.weight());

    let mut missing: Vec<&Unit> = ordered
        .iter()
        .filter(|(k, _)| !covered(k))
        .map(|(_, u)| *u)
        .collect();
    missing.sort_by(|a, b| {
        (a.tier, Reverse(a.count), &a.display).cmp(&(b.tier, Reverse(b.count), &b.display))
    });
    Some(TieredCoverage {
        ats: (matched / total * 100.0).round(),
        gaps: missing
            .into_iter()
            .take(MAX_GAPS)
            .map(|u| u.display.clone())
            .collect(),
        keyword_count: units.len(),
    })
}
