//! Before/after of #1650 on realistic EN + DE postings. `cargo test -p ajh-tauri --lib \
//! keywords::tests::shift -- --ignored --nocapture` prints the table; the non-ignored test pins
//! the direction (a résumé that covers an ad's real skills no longer scores worse for the ad's
//! boilerplate).

use super::benefits::strip_benefit_sections;
use super::*;

const PAIRS: &[(&str, &str, &str, &str)] = &[
    (
        "EN eeo-heavy platform",
        "Senior Platform Engineer",
        include_str!("fixtures/ad_en_eeo.txt"),
        include_str!("fixtures/resume_en.txt"),
    ),
    (
        "EN wrapped eeo tail",
        "Backend Engineer",
        include_str!("fixtures/ad_en_wrapped_eeo_tail.txt"),
        include_str!("fixtures/resume_en.txt"),
    ),
    (
        "EN marketing (match)",
        "Marketing Manager",
        include_str!("fixtures/ad_en_marketing.txt"),
        include_str!("fixtures/resume_en_marketing.txt"),
    ),
    (
        "EN marketing (tech cv)",
        "Marketing Manager",
        include_str!("fixtures/ad_en_marketing.txt"),
        include_str!("fixtures/resume_en.txt"),
    ),
    (
        "DE backend",
        "Softwareentwickler Backend",
        include_str!("fixtures/ad_de.txt"),
        include_str!("fixtures/resume_de.txt"),
    ),
    (
        "DE vertrieb (match)",
        "Vertriebsmitarbeiter Innendienst",
        include_str!("fixtures/ad_de_sales.txt"),
        include_str!("fixtures/resume_de_sales.txt"),
    ),
    (
        "DE vertrieb (tech cv)",
        "Vertriebsmitarbeiter Innendienst",
        include_str!("fixtures/ad_de_sales.txt"),
        include_str!("fixtures/resume_de.txt"),
    ),
];

/// The pre-#1650 pipeline: benefits stripped only, every token a flat, equal keyword.
fn before(title: &str, ad: &str, resume: &str) -> f64 {
    let job = format!(
        "{title}\n{}",
        markdown_to_plain(&strip_benefit_sections(ad))
    );
    let stemmer = make_stemmer(&job);
    keyword_coverage(&keywords(&job, &stemmer), &keywords(resume, &stemmer)).map_or(0.0, |c| c.0)
}

fn after(title: &str, ad: &str, resume: &str) -> f64 {
    coverage_score(resume, &posting_text_blob(title, Some(ad), None).unwrap())
}

#[test]
#[ignore = "measurement: prints the before/after table"]
fn print_score_shift_table() {
    println!(
        "{:<26} {:>7} {:>6} {:>6}",
        "pair", "before", "after", "delta"
    );
    for (name, title, ad, resume) in PAIRS {
        let (b, a) = (before(title, ad, resume), after(title, ad, resume));
        println!("{name:<26} {b:>7} {a:>6} {:>+6}", a - b);
    }
}

#[test]
fn a_matching_resume_scores_higher_once_boilerplate_is_gone() {
    for (name, title, ad, resume) in PAIRS
        .iter()
        .filter(|p| p.0.contains("eeo") || p.0.contains("(match)") || p.0 == "DE backend")
    {
        let (b, a) = (before(title, ad, resume), after(title, ad, resume));
        assert!(a >= b, "{name}: {b} -> {a}");
    }
}

#[test]
fn a_mismatched_resume_still_scores_low() {
    for (name, title, ad, resume) in PAIRS.iter().filter(|p| p.0.contains("tech cv")) {
        assert!(
            after(title, ad, resume) < 50.0,
            "{name}: {}",
            after(title, ad, resume)
        );
    }
}
