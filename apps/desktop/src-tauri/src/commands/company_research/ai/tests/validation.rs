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

#[test]
fn a_hook_in_the_companys_own_voice_is_recognised() {
    for own in [
        "Wir haben ein neues Werkzeug gebaut",
        "We launched X",
        "Our team grew",
        "Unsere Werkstatt",
        "us too",
        "We're hiring",
    ] {
        assert!(in_company_voice(own), "{own}");
    }
    for neutral in [
        "Launched X in 2026",
        "They run workshops",
        "Wirtschaft ist ihr Thema",
        "Unser",
        "",
    ] {
        assert_eq!(in_company_voice(neutral), neutral == "Unser", "{neutral}");
    }
}

#[test]
fn a_company_voice_pronoun_after_an_intro_phrase_is_recognised() {
    for own in [
        "In Berlin, we build rocket engines for satellites.",
        "In Köln entwickeln wir Raketentriebwerke",
        "Since 2020 our team has grown",
    ] {
        assert!(in_company_voice(own), "{own}");
    }
    for neutral in [
        "Expanding into the US market",
        "Builds rocket engines in Berlin",
        "In Berlin entwickelt das Team Triebwerke",
    ] {
        assert!(!in_company_voice(neutral), "{neutral}");
    }
}

#[test]
fn a_first_person_hook_is_dropped_from_the_brief() {
    let pages = [(
        "https://acme.example/",
        "Acme builds rocket engines for small satellites".to_string(),
    )];
    let raw = json!({ "summary": "Rockets.", "hooks": [
        { "text": "We build rocket engines for satellites", "page": 0 },
        { "text": "Builds rocket engines for satellites", "page": 0 }]});
    let hooks = parse_brief(&raw, &pages).unwrap().hooks;
    assert_eq!(hooks.len(), 1);
    assert!(hooks[0].text.starts_with("Builds"));
}

const EN_RESUME: &str =
    "Senior software engineer with six years of experience building reliable backend services, \nleading small teams and shipping production systems for customers across Europe and North America.";
const DE_FIT: &str = "Die Kandidatin bringt mehrjährige Erfahrung in der Entwicklung zuverlässiger Backend-Dienste mit und passt damit gut zu den ausgeschriebenen Stellen des Unternehmens in Berlin.";
const EN_FIT: &str =
    "The candidate brings several years of experience building reliable backend services and fits well with the open roles the company advertises in Berlin.";

fn fit_answer(angle: &str) -> Value {
    json!({ "overlaps": [{ "point": "Backend", "quote": "building reliable backend services" }], "gaps": [], "angle": angle })
}

/// Runs `fit` against an English résumé; returns (system prompts seen, fit angle).
async fn fit_in(answers: [&'static str; 2]) -> (Vec<String>, String) {
    let r = Resume {
        id: "d".into(),
        text: EN_RESUME.into(),
    };
    let seen = std::cell::RefCell::new(Vec::new());
    let (f, _) = fit(
        &brief_value(),
        &[],
        Some(&r),
        far(),
        Some(|s: String, _u: String| {
            let n = seen.borrow().len();
            seen.borrow_mut().push(s);
            let a = answers[n.min(1)];
            async move { Ok(fit_answer(a)) }
        }),
    )
    .await;
    (seen.into_inner(), f.unwrap().angle)
}

#[tokio::test]
async fn a_fit_in_another_language_is_retried_once_naming_the_resume_language() {
    let (seen, angle) = fit_in([DE_FIT, EN_FIT]).await;
    assert_eq!(seen.len(), 2);
    assert!(seen[1].ends_with("Write in English."));
    assert_eq!(angle, EN_FIT, "the retry's answer is used");
}

#[test]
fn a_german_angle_is_not_masked_by_english_overlaps() {
    let fit = Fit {
        angle: DE_FIT.into(),
        overlaps: vec![EN_FIT.into(), EN_FIT.into()],
        gaps: vec![EN_FIT.into()],
        resume_id: String::new(),
    };
    assert_eq!(fit_language_fix(EN_RESUME, &fit), Some("English"));
}

#[tokio::test]
async fn a_fit_in_the_resume_language_is_not_retried_and_a_second_miss_does_not_loop() {
    let (seen, _) = fit_in([EN_FIT, DE_FIT]).await;
    assert_eq!(seen.len(), 1);
    let (seen, angle) = fit_in([DE_FIT, DE_FIT]).await;
    assert_eq!(seen.len(), 2, "one retry, no loop");
    assert_eq!(angle, DE_FIT, "still wrong: the result is kept");
}
