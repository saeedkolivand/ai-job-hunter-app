//! `tiered_coverage`: the tier- and repeat-weighted coverage kernel and its lexicon (#1650).
//! Realistic EEO-heavy / German / French specimens, no mocks.

use super::skills::{repeat_factor, SkillTier};
use super::*;

const EEO_AD: &str = include_str!("fixtures/ad_en_eeo.txt");
const DE_AD: &str = include_str!("fixtures/ad_de.txt");
const FR_AD: &str = include_str!("fixtures/ad_fr.txt");
const RESUME_EN: &str = include_str!("fixtures/resume_en.txt");
const RESUME_DE: &str = include_str!("fixtures/resume_de.txt");

fn blob(title: &str, description: &str) -> String {
    posting_text_blob(title, Some(description), None).expect("fixture has text")
}

fn cover(job: &str, resume: &str) -> TieredCoverage {
    tiered_coverage(job, resume, None, true).expect("job has keywords")
}

fn position(gaps: &[String], word: &str) -> usize {
    gaps.iter()
        .position(|g| g == word)
        .unwrap_or_else(|| panic!("`{word}` not in gaps {gaps:?}"))
}

#[test]
fn eeo_heavy_ad_yields_no_boilerplate_gaps() {
    let job = blob("Senior Platform Engineer", EEO_AD);
    // A résumé that shares nothing, so EVERY job keyword is a gap and the 15-cap is the only limit.
    let gaps = cover(&job, "painter and decorator").gaps;
    for boilerplate in [
        "accommodations",
        "accordance",
        "affirmative",
        "adverse",
        "administered",
        "applicable",
        "veteran",
        "privacy",
        "headquartered",
    ] {
        assert!(
            !gaps.iter().any(|g| g == boilerplate),
            "`{boilerplate}` is a gap: {gaps:?}"
        );
    }
    assert!(gaps.contains(&"kubernetes".to_string()), "{gaps:?}");
}

#[test]
fn a_matching_resume_covers_the_eeo_ad_well() {
    let job = blob("Senior Platform Engineer", EEO_AD);
    let cov = cover(&job, RESUME_EN);
    assert!(
        cov.ats >= 60.0,
        "a résumé covering the real skills must score well, got {}",
        cov.ats
    );
}

#[test]
fn hard_skill_gaps_rank_before_soft_and_other() {
    let job = "Kubernetes and Terraform engineer with strong communication, \
               reliable delivery and a pleasant personality";
    let gaps = cover(job, "painter").gaps;
    let hard = position(&gaps, "kubernetes").max(position(&gaps, "terraform"));
    let soft = position(&gaps, "communication");
    let other = position(&gaps, "pleasant");
    assert!(hard < soft && soft < other, "tier order broken: {gaps:?}");
}

#[test]
fn within_a_tier_the_more_repeated_keyword_ranks_first() {
    let job = "kafka terraform terraform terraform docker";
    let gaps = cover(job, "painter").gaps;
    assert!(
        position(&gaps, "terraform") < position(&gaps, "docker"),
        "{gaps:?}"
    );
    assert!(
        position(&gaps, "docker") < position(&gaps, "kafka"),
        "alpha tiebreak: {gaps:?}"
    );
}

#[test]
fn a_multi_word_skill_is_one_keyword_matched_whole() {
    let job = "We need machine learning and rust";
    let has = cover(job, "machine learning and rust");
    assert_eq!(has.ats, 100.0);
    // Without the phrase's words the whole phrase is ONE gap.
    let lacking = cover(job, "rust and nothing else");
    assert!(
        lacking.ats < 100.0 && lacking.gaps == vec!["machine learning"],
        "{:?}",
        lacking.gaps
    );
    // Having every word of it somewhere covers it (leniency on the résumé side, by design).
    assert_eq!(
        cover(job, "rust; machine shop teaching hands-on learning").ats,
        100.0
    );
    // The phrase consumes its tokens: "machine" / "learning" are not separate gaps.
    let none = cover(job, "painter");
    assert!(
        !none.gaps.iter().any(|g| g == "machine" || g == "learning"),
        "{:?}",
        none.gaps
    );
}

#[test]
fn a_hard_skill_outweighs_a_soft_skill_outweighs_a_filler_word() {
    // One unit each, so coverage is just the matched unit's share of the weight.
    let job = "kubernetes communication pleasant";
    let hard = cover(job, "kubernetes").ats; // 3 / 6
    let soft = cover(job, "communication").ats; // 2 / 6
    let other = cover(job, "pleasant").ats; // 1 / 6
    assert!(hard > soft && soft > other, "{hard} {soft} {other}");
    assert_eq!((hard, soft, other), (50.0, 33.0, 17.0));
}

#[test]
fn tier_weights_and_repeat_cap_keep_tier_dominance() {
    assert!(SkillTier::Hard.weight() > SkillTier::Soft.weight());
    assert!(SkillTier::Soft.weight() > SkillTier::Other.weight());
    assert_eq!(repeat_factor(0), 1.0);
    assert_eq!(repeat_factor(1), 1.0);
    assert!(repeat_factor(2) > 1.0 && repeat_factor(2) < repeat_factor(5));
    // Boundary: even an absurdly repeated filler word weighs less than a hard skill said once.
    assert!(SkillTier::Other.weight() * repeat_factor(1_000_000) <= SkillTier::Hard.weight());
    assert_eq!(repeat_factor(1_000_000), repeat_factor(10_000));
}

#[test]
fn german_ad_scores_with_the_german_lexicon_and_no_legal_gaps() {
    let job = blob("Softwareentwickler Backend", DE_AD);
    let gaps = cover(&job, "Gärtner und Florist").gaps;
    for boilerplate in [
        "chancengleichheit",
        "datenschutzerklärung",
        "karriereportal",
        "schwerbehinderte",
    ] {
        assert!(
            !gaps.iter().any(|g| g == boilerplate),
            "`{boilerplate}` is a gap: {gaps:?}"
        );
    }
    assert!(gaps.contains(&"kubernetes".to_string()), "{gaps:?}");
    let cov = cover(&job, RESUME_DE);
    assert!(cov.ats >= 60.0, "got {}", cov.ats);
}

#[test]
fn a_language_without_a_lexicon_keeps_flat_scoring_and_alphabetical_gaps() {
    let job = blob("Ingénieur logiciel backend", FR_AD);
    let resume = "Ingénieur logiciel avec Python et Docker";
    let cov = tiered_coverage(&job, resume, None, true).unwrap();
    // Exactly the flat kernel: unweighted share, alphabetical gaps, no tier ordering.
    let stemmer = make_stemmer(&job);
    let flat = keyword_coverage(&keywords(&job, &stemmer), &keywords(resume, &stemmer)).unwrap();
    assert_eq!(cov.ats, flat.0);
    let mut sorted = cov.gaps.clone();
    sorted.sort();
    assert_eq!(
        cov.gaps, sorted,
        "uncurated language must keep the deterministic alpha order"
    );
    assert_eq!(cov.keyword_count, keywords(&job, &stemmer).len());
}

#[test]
fn zero_overlap_empty_and_garbled_ads_are_distinguished() {
    let zero = cover("rust kubernetes docker", "painter").ats;
    assert!(
        zero == 0.0 && zero.is_sign_positive(),
        "zero overlap must be +0, got {zero:?}"
    );
    assert!(tiered_coverage("", "rust", None, true).is_none());
    assert!(tiered_coverage("!!! ??? ---", "rust", None, true).is_none());
    assert!(tiered_coverage("a an of 12 345", "rust", None, true).is_none());
}

#[test]
fn scoring_is_deterministic_and_unaligned_stays_unstemmed() {
    let job = blob("Senior Platform Engineer", EEO_AD);
    let a = cover(&job, RESUME_EN);
    let b = cover(&job, RESUME_EN);
    assert_eq!((a.ats, &a.gaps), (b.ats, &b.gaps));
    // Divergent languages: single tokens only, still tiered, still symmetric on tech tokens.
    let cross = tiered_coverage("kubernetes docker kafka", "docker", None, false).unwrap();
    assert_eq!(cross.ats, 33.0);
    assert_eq!(cross.gaps, vec!["kafka", "kubernetes"]);
}

#[test]
fn cached_resume_tokens_and_live_extraction_agree() {
    let job = blob("Senior Platform Engineer", EEO_AD);
    let tokens: Vec<String> = keywords_normalized(RESUME_EN).into_iter().collect();
    let cached = tiered_coverage(&job, RESUME_EN, Some(&tokens), true).unwrap();
    assert_eq!(cached.ats, cover(&job, RESUME_EN).ats);
}

#[test]
fn short_supplement_skills_survive_tokenizing_on_both_sides() {
    let job = "Backend role using PHP, Lua and LLM tooling with JWT auth, plus Kubernetes.";
    // A present short skill is covered (never a gap); a missing one shows as a gap.
    let present = cover(
        job,
        "Backend role using php lua llm tooling with jwt auth plus kubernetes",
    );
    assert_eq!(present.ats, 100.0, "{:?}", present.gaps);
    let gaps = cover(job, "I know kubernetes only").gaps;
    for short in ["php", "lua", "llm", "jwt"] {
        assert!(
            gaps.iter().any(|g| g == short),
            "`{short}` missing from {gaps:?}"
        );
    }
}

#[test]
fn scikit_learn_matches_in_both_spellings_and_is_a_hard_skill() {
    let hyphen = "We train models with scikit-learn and pandas in our data team.";
    let alias = "We train models with sklearn and pandas in our data team.";
    assert_eq!(cover(hyphen, alias).ats, 100.0);
    assert_eq!(cover(alias, hyphen).ats, 100.0);
    let gaps = cover(hyphen, "painter").gaps;
    assert!(!gaps.iter().any(|g| g == "learn"), "{gaps:?}");
    let pos = |w: &str| {
        gaps.iter()
            .position(|g| g == w)
            .unwrap_or_else(|| panic!("{w} in {gaps:?}"))
    };
    assert!(
        pos("scikit-learn") < pos("team"),
        "hard before other: {gaps:?}"
    );
}

#[test]
fn identical_job_and_resume_text_scores_100_whatever_the_language() {
    for text in [
        "Senior engineer building Rust services on Kubernetes with Terraform, Kafka and Docker.",
        "Softwareentwickler für Backend-Systeme mit Java, Kubernetes, Docker und Kafka im agilen Team.",
        "kafka terraform terraform terraform docker",
        "Ingénieur logiciel avec Python, Docker et Kubernetes pour notre plateforme de paiement.",
    ] {
        assert_eq!(cover(text, text).ats, 100.0, "{text}");
    }
}
