//! Hook grounding, résumé-quoted overlaps, contact-data scrubbing and prompt limits.

use super::*;

#[test]
fn the_fit_prompt_never_cuts_roles_even_with_a_huge_brief() {
    let mut b = brief_value();
    b.summary = "x".repeat(200_000);
    b.products = vec!["p".repeat(200); 10];
    let roles: Vec<Role> = (0..20)
        .map(|i| Role {
            title: format!("{i}-{}", "t".repeat(190)),
            location: String::new(),
            url: "https://x.example/1".into(),
        })
        .collect();
    let prompt = fit_prompt(&b, &roles, "cv");
    for i in 0..20 {
        assert!(prompt.contains(&format!("\"{i}-")), "role {i} was cut");
    }
    assert_eq!(prompt.matches("</company_research>").count(), 1);
}

#[test]
fn hooks_need_distinctive_words_from_the_cited_page() {
    let page = "Acme builds rocket engines for small satellites in Berlin";
    assert!(grounded("Your rocket engines for satellites", page));
    assert!(!grounded("Congrats on the Series B funding round", page));
    assert!(grounded("Nice satellites!", page));
    assert!(!grounded("Nice satellites and quantum toasters", page));
    assert!(
        !grounded("Hi", page),
        "no distinctive word, nothing to ground"
    );
}

#[test]
fn only_overlaps_quoted_from_the_resume_survive() {
    let cv = "Rust engineer, 6 years in embedded systems.\n\u{2022} Led the CAN-bus firmware team";
    let v = json!([
        { "point": "Embedded", "quote": "Rust Engineer, 6 years in EMBEDDED systems" },
        { "point": "Firmware lead", "quote": "led the CAN bus firmware team" },
        { "point": "Cloud", "quote": "ran kubernetes in production" },
        { "point": "No quote" },
        { "point": "Too short", "quote": "Rust" },
        "bare string overlap"
    ]);
    assert_eq!(
        grounded_overlaps(Some(&v), cv),
        ["Embedded", "Firmware lead"]
    );
}

#[test]
fn an_overlap_point_must_be_supported_by_its_own_quote() {
    let cv = "Rust engineer, 6 years in embedded systems.";
    let v = json!([
        { "point": "Expert in Kubernetes administration", "quote": "Rust engineer, 6 years in embedded systems" },
        { "point": "Embedded Rust", "quote": "Rust engineer, 6 years in embedded systems" },
    ]);
    assert_eq!(grounded_overlaps(Some(&v), cv), ["Embedded Rust"]);
}

#[test]
fn local_phone_numbers_go_but_year_ranges_stay() {
    assert_eq!(scrub_contact_data("Call 555-0123 now"), "Call   now");
    assert_eq!(scrub_contact_data("Call (555) 0123 now"), "Call   now");
    assert_eq!(
        scrub_contact_data("Founded 2015-2020, 1998 - 2004"),
        "Founded 2015-2020, 1998 - 2004"
    );
}

#[tokio::test]
async fn email_and_phone_data_is_scrubbed_from_every_answer_text() {
    let (b, _, _, _) = brief_with(Ok(json!({
        "summary": "Call +49 (0)30 1234 5678 or mail ceo.jane@acme.example about our engines in 2015-2020.",
        "products": ["Engines (sales: sales@acme.example)"],
        "hooks": [{ "text": "Small satellites reach press@acme.example +49 30 12345678", "page": 0 }]
    })))
    .await;
    let b = b.unwrap();
    assert_eq!(b.summary, "Call or mail about our engines in 2015-2020.");
    assert_eq!(b.products, ["Engines (sales: )"]);
    assert_eq!(b.hooks[0].text, "Small satellites reach");
}

#[test]
fn the_brief_prompt_forbids_personal_data_about_individuals() {
    for needle in [
        "personal data about individuals",
        "email addresses",
        "phone numbers",
        "home addresses",
    ] {
        assert!(BRIEF_SYSTEM.contains(needle), "{needle}");
    }
}

#[test]
fn page_numbers_are_read_as_models_write_them() {
    assert_eq!(page_index(&json!(2)), Some(2));
    assert_eq!(page_index(&json!(2.0)), Some(2));
    assert_eq!(page_index(&json!(" 3 ")), Some(3));
    assert_eq!(page_index(&json!(1.5)), None);
    assert_eq!(page_index(&json!(-1)), None);
    assert_eq!(page_index(&json!(null)), None);
}
