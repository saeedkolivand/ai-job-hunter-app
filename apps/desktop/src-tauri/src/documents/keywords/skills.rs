//! The bundled offline skills lexicon and the tier weights built on it (issue #1650).
//!
//! Without it every non-stopword token of a job ad is a *job keyword* of equal weight, so a
//! wrapped-up legal paragraph counts like "Kubernetes". With it, each keyword is a **hard skill**
//! (named tool, technique or domain knowledge), a **soft skill** (a transversal competence) or an
//! **other keyword** (anything the lexicon does not know). The lexicon is the ESCO skill labels
//! (`data/esco_skills_<lang>.tsv`, derived by `scripts/build-esco-skills.mjs`, licence in
//! `data/README.md`) plus the hand-curated lists next to it (`data/{tech,soft}_supplement.txt` and
//! `data/generic_words.txt`, which regeneration never touches).
//!
//! Only English and German have a list. Any other language gets no lexicon
//! ([`lexicon_for`] → `None`) and the caller keeps the flat, unweighted scoring.

use std::collections::HashMap;
use std::sync::LazyLock;

use rust_stemmers::{Algorithm, Stemmer};

use super::language::stopwords_for_lang;
use super::{normalize_list_with_stopwords, SHORT_TECH_TERMS, SYNONYMS};

/// Longest skill phrase, in kernel tokens, that is matched as ONE keyword.
pub(super) const MAX_SKILL_WORDS: usize = 4;

/// What kind of keyword a job-ad token is. Declaration order IS the rank order (hard first):
/// the derived `Ord` sorts gaps with it.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum SkillTier {
    /// A named tool, technique or domain knowledge ("kubernetes", "machine learning").
    Hard,
    /// A transversal competence ("communication", "teamwork").
    Soft,
    /// Any other surviving ad token; the lexicon has no opinion on it.
    Other,
}

impl SkillTier {
    /// THE tier weights: the single place that says how much more a hard skill counts than a soft
    /// skill, and a soft skill than an ordinary keyword. Tuning them is a scoring change and needs
    /// a `MATCH_FORMULA_VERSION` bump.
    pub const fn weight(self) -> f64 {
        match self {
            Self::Hard => 3.0,
            Self::Soft => 2.0,
            Self::Other => 1.0,
        }
    }
}

/// Upper bound of [`repeat_factor`]. Below the smallest tier gap (1.0 → 2.0 = ×2), so repeating a
/// filler word can never outweigh stating a hard skill once.
const REPEAT_CAP: f64 = 2.0;

/// How much extra a keyword weighs for being repeated `count` times in the ad: 1 for a single
/// mention, growing with the log of the count, capped at [`REPEAT_CAP`] (log, not linear, so
/// stuffing a word into an ad does not drown the rest).
pub fn repeat_factor(count: usize) -> f64 {
    (1.0 + (count.max(1) as f64).ln()).min(REPEAT_CAP)
}

/// Stem a normalized token the way [`super::apply_stemmer`] does (short tech terms bypass it).
pub(super) fn stem_token(token: &str, stemmer: &Stemmer) -> String {
    if SHORT_TECH_TERMS.contains(&token) {
        token.to_string()
    } else {
        stemmer.stem(token).into_owned()
    }
}

/// Stemmed-phrase → tier. Keys are the kernel tokens of a label, stemmed with the lexicon
/// language's stemmer and joined by a single space — the shape a job-ad token window is looked up in.
pub(super) struct Lexicon(HashMap<String, SkillTier>);

impl Lexicon {
    pub(super) fn tier(&self, key: &str) -> Option<SkillTier> {
        self.0.get(key).copied()
    }
}

const TECH_SUPPLEMENT: &str = include_str!("data/tech_supplement.txt");
const SOFT_SUPPLEMENT: &str = include_str!("data/soft_supplement.txt");
const GENERIC_WORDS: &str = include_str!("data/generic_words.txt");

/// The terms of a hand-curated list file: one per line, `#` lines are comments.
fn curated(file: &'static str) -> impl Iterator<Item = &'static str> {
    file.lines()
        .map(str::trim)
        .filter(|l| !l.is_empty() && !l.starts_with('#'))
}

/// `tsv`: `label<TAB>tier` rows (`h` hard / `s` soft). Normalized and stemmed exactly like job-ad
/// text, so both sides of the lookup are symmetric.
fn build(lang: &str, algorithm: Algorithm, tsv: &str) -> Lexicon {
    let stemmer = Stemmer::create(algorithm);
    let stopwords = stopwords_for_lang(lang);
    let key_of = |label: &str| -> Option<String> {
        let tokens = normalize_list_with_stopwords(label, stopwords);
        // A multi-word label that collapses to ONE token ("work in teams" → "teams") would turn
        // an ordinary word into a skill; only a label that really is one word may stand alone.
        let words = label.split_whitespace().count();
        if tokens.is_empty() || tokens.len() > MAX_SKILL_WORDS || (words > 1 && tokens.len() == 1) {
            return None;
        }
        let stems: Vec<String> = tokens.iter().map(|t| stem_token(t, &stemmer)).collect();
        Some(stems.join(" "))
    };
    let mut map: HashMap<String, SkillTier> = HashMap::new();
    let mut add = |label: &str, tier: SkillTier| {
        if let Some(key) = key_of(label) {
            let slot = map.entry(key).or_insert(tier);
            *slot = (*slot).min(tier); // Hard < Soft: a label any concept uses as hard stays hard
        }
    };
    for row in tsv.lines() {
        let Some((label, tier)) = row.split_once('\t') else {
            continue;
        };
        add(
            label,
            if tier == "s" {
                SkillTier::Soft
            } else {
                SkillTier::Hard
            },
        );
    }
    // The supplement: ESCO lags on newer tools, and the kernel already treats the short tech terms
    // and the synonym targets as tech.
    for term in curated(TECH_SUPPLEMENT)
        .chain(SHORT_TECH_TERMS.iter().copied())
        .chain(SYNONYMS.iter().map(|(_, canon)| *canon))
    {
        add(term, SkillTier::Hard);
    }
    // Curated overrides win over ESCO: forced soft, and plain words dropped.
    let soft: Vec<String> = curated(SOFT_SUPPLEMENT).filter_map(key_of).collect();
    let generic: Vec<String> = curated(GENERIC_WORDS).filter_map(key_of).collect();
    for key in soft {
        map.insert(key, SkillTier::Soft);
    }
    for key in generic {
        map.remove(&key);
    }
    Lexicon(map)
}

static LEXICON_EN: LazyLock<Lexicon> = LazyLock::new(|| {
    build(
        "en",
        Algorithm::English,
        include_str!("data/esco_skills_en.tsv"),
    )
});
static LEXICON_DE: LazyLock<Lexicon> = LazyLock::new(|| {
    build(
        "de",
        Algorithm::German,
        include_str!("data/esco_skills_de.tsv"),
    )
});

/// The lexicon for an ISO-639-1 tag, `None` for every language without one.
pub(super) fn lexicon_for(lang: &str) -> Option<&'static Lexicon> {
    match lang {
        "en" => Some(&LEXICON_EN),
        "de" => Some(&LEXICON_DE),
        _ => None,
    }
}
