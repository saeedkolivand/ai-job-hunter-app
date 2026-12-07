//! `strip_boilerplate`: legal / company / apply sections and sentences leave the scoring blob, real
//! ad prose stays — against realistic, line-WRAPPED specimens (the failure mode a line-based
//! filter has: "equal opportunity employer" split across two lines).

use super::super::boilerplate::strip_boilerplate;

const EEO_AD: &str = include_str!("fixtures/ad_en_eeo.txt");
const WRAPPED_TAIL_AD: &str = include_str!("fixtures/ad_en_wrapped_eeo_tail.txt");
const DE_AD: &str = include_str!("fixtures/ad_de.txt");

fn lower(s: &str) -> String {
    s.to_lowercase()
}

#[test]
fn eeo_privacy_and_about_us_are_removed_requirements_stay() {
    let out = lower(&strip_boilerplate(EEO_AD));
    for gone in [
        "accommodations",
        "accordance",
        "affirmative",
        "adverse",
        "protected veteran",
        "privacy notice",
        "headquartered",
        "founded in",
    ] {
        assert!(!out.contains(gone), "`{gone}` survived:\n{out}");
    }
    for kept in [
        "kubernetes clusters on aws",
        "terraform",
        "postgresql and kafka",
    ] {
        assert!(out.contains(kept), "`{kept}` was eaten:\n{out}");
    }
}

#[test]
fn a_hard_wrapped_equal_opportunity_sentence_is_removed_across_the_wrap() {
    // "Equal / Opportunity" is split by a line break in the specimen: only a paragraph-level match
    // sees the phrase.
    assert!(WRAPPED_TAIL_AD.contains("Equal\nOpportunity"));
    let out = lower(&strip_boilerplate(WRAPPED_TAIL_AD));
    for gone in ["opportunity", "discriminate", "diversity", "inclusive"] {
        assert!(!out.contains(gone), "`{gone}` survived:\n{out}");
    }
    assert!(out.contains("rust and postgresql") && out.contains("kafka event"));
    assert!(
        out.contains("solid rust or go experience"),
        "bullets must survive"
    );
}

#[test]
fn german_chancengleichheit_datenschutz_and_bewerbung_are_removed() {
    let out = lower(&strip_boilerplate(DE_AD));
    for gone in [
        "chancengleichheit",
        "schwerbehinderte",
        "datenschutz",
        "karriereportal",
        "gegründet",
    ] {
        assert!(!out.contains(gone), "`{gone}` survived:\n{out}");
    }
    for kept in ["spring boot", "kubernetes", "teamfähigkeit", "scrum"] {
        assert!(out.contains(kept), "`{kept}` was eaten:\n{out}");
    }
}

#[test]
fn real_requirement_prose_that_mentions_the_topics_is_not_eaten() {
    // Single words and topical nouns are NOT phrases: these are genuine requirements.
    let ad = "Requirements\n\n\
              - Experience promoting diversity and inclusion in engineering teams\n\
              - Knowledge of data protection regulations such as GDPR\n\
              - Comfortable with a fast-paced, accommodating environment\n";
    let out = lower(&strip_boilerplate(ad));
    for kept in [
        "diversity and inclusion",
        "data protection regulations",
        "gdpr",
        "accommodating",
    ] {
        assert!(out.contains(kept), "`{kept}` was eaten:\n{out}");
    }
}

#[test]
fn a_boilerplate_section_ends_at_the_next_plain_text_heading() {
    let ad = "Privacy Notice\n\nWe store your data safely.\n\nYour Impact\n\nYou will own Terraform modules.\n";
    let out = lower(&strip_boilerplate(ad));
    assert!(!out.contains("store your data"));
    assert!(
        out.contains("terraform modules"),
        "section ran past its heading:\n{out}"
    );
}

#[test]
fn text_without_boilerplate_is_unchanged() {
    let ad = "Build Rust services.\nDeploy with Docker.\n- Kafka experience\n";
    assert_eq!(strip_boilerplate(ad), ad.trim_end_matches('\n'));
}
