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

fn blob(ad: &str) -> String {
    super::super::posting_text_blob("", Some(ad), None)
        .unwrap_or_default()
        .to_lowercase()
}

#[test]
fn single_newline_ads_keep_the_requirements_after_a_boilerplate_section() {
    // No blank lines anywhere: a pasted ad. Each probe used to lose its requirement.
    let a = blob("About us\nWe build payments.\nYour role\nYou will write Rust and Kubernetes services.\nRequirements\n- Rust");
    assert!(
        a.contains("rust and kubernetes") && !a.contains("payments"),
        "{a}"
    );
    let b = blob("Über uns\nWir bauen Software.\nÜber dich\nDu kennst Java und Kubernetes.");
    assert!(
        b.contains("java und kubernetes") && !b.contains("software"),
        "{b}"
    );
    let c = blob(
        "Hiring process\nWe talk to you twice.\nWhat we expect\nRust, Kafka, Docker experience",
    );
    assert!(
        c.contains("rust, kafka, docker") && !c.contains("talk to you"),
        "{c}"
    );
    let d = blob("About us:\nWe are a small team.\n- Must know Rust\n- Must know Kafka");
    assert!(
        d.contains("must know rust") && d.contains("must know kafka") && !d.contains("small team"),
        "{d}"
    );
}

#[test]
fn a_hard_wrapped_eeo_paragraph_without_blank_lines_ends_at_the_next_title() {
    let ad = "Equal Opportunity Employer\nAcme is an equal opportunity employer and welcomes\n\
              applicants of every background and\nexperience level.\nYour Impact\nYou will own Terraform modules.";
    let out = blob(ad);
    assert!(
        !out.contains("welcomes") && !out.contains("experience level"),
        "{out}"
    );
    assert!(out.contains("terraform modules"), "{out}");
}

#[test]
fn a_skills_list_naming_a_boilerplate_heading_keeps_its_neighbours() {
    let out = blob("Skills\nGDPR\nData protection\nISO 27001\nPenetration testing");
    assert!(
        out.contains("iso 27001") && out.contains("penetration testing"),
        "{out}"
    );
    let de = blob("Kenntnisse\nJava\nKontakt\nKubernetes\nDocker");
    assert!(de.contains("kubernetes") && de.contains("docker"), "{de}");
}

#[test]
fn sentences_that_carry_skills_survive_even_with_a_legal_looking_opening() {
    for (ad, kept) in [
        (
            "Qualified applicants will have 5+ years of Rust and Kubernetes experience.",
            "rust and kubernetes",
        ),
        (
            "You must be authorized to work in the US and have strong Terraform skills.",
            "terraform",
        ),
        (
            "Headquartered in Berlin, we run Rust and Kafka on Kubernetes.",
            "rust and kafka",
        ),
    ] {
        assert!(blob(ad).contains(kept), "dropped: {ad}");
    }
}

#[test]
fn how_to_apply_section_ends_at_the_requirements_heading() {
    let out = blob("How to apply\nSend your CV by email to jobs.\nRequirements\n- Rust and Kafka");
    assert!(
        !out.contains("send your cv") && out.contains("rust and kafka"),
        "{out}"
    );
    let de =
        blob("Bewerbung\nSchicken Sie uns Ihren Lebenslauf.\nAnforderungen\n- Java und Docker");
    assert!(
        !de.contains("lebenslauf") && de.contains("java und docker"),
        "{de}"
    );
}

#[test]
fn requirement_bullets_with_legal_sounding_words_survive() {
    for (ad, kept) in [
        (
            "- Maintain Kubernetes clusters pursuant to internal security policies.",
            "kubernetes clusters",
        ),
        (
            "- Draft privacy policy updates in Terraform-managed docs.",
            "terraform",
        ),
        (
            "- Run systems in accordance with applicable regulations using Rust.",
            "rust",
        ),
    ] {
        assert!(blob(ad).contains(kept), "dropped: {ad}");
    }
}

#[test]
fn a_bullet_is_never_joined_with_the_prose_after_it() {
    let out = blob("Requirements\n- Rust\nWe are an equal opportunity employer.");
    assert!(out.contains("- rust") || out.contains("rust"), "{out}");
    assert!(!out.contains("equal opportunity"), "{out}");
    let wrapped = blob("Requirements\n- Rust and\n  Kubernetes services\nWe do not discriminate on the basis of race.");
    assert!(
        wrapped.contains("kubernetes services") && !wrapped.contains("discriminate"),
        "{wrapped}"
    );
}
