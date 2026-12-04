use std::time::Duration;

use super::*;

fn far() -> Instant {
    Instant::now() + Duration::from_secs(30)
}

fn src() -> Brief {
    Brief {
        summary: "Raketenmotoren.".into(),
        products: vec!["Triebwerke".into(), "Tanks".into()],
        hooks: vec![Hook {
            text: "Startete X".into(),
            source_url: "https://acme.example/a".into(),
        }],
        ..Brief::default()
    }
}

async fn run(language: &str, answer: Value) -> AppResult<Brief> {
    translate_brief(&src(), language, far(), |_s, _u| async move { Ok(answer) }).await
}

fn good() -> Value {
    json!({
        "summary": "Rocket engines.",
        "products": ["Engines", "Tanks"],
        "customers": [], "techStack": [], "values": [], "locations": [],
        "hooks": ["Launched X"],
    })
}

#[tokio::test]
async fn hook_source_urls_come_from_the_input_not_the_model() {
    let mut a = good();
    a["hooks"] = json!([{ "text": "ignored" }]);
    assert!(run("en", a).await.is_err());
    let mut a = good();
    a["sourceUrl"] = json!("https://evil.example");
    let b = run("EN", a).await.unwrap();
    assert_eq!(b.hooks[0].text, "Launched X");
    assert_eq!(b.hooks[0].source_url, "https://acme.example/a");
    assert_eq!(b.products, ["Engines", "Tanks"]);
}

#[tokio::test]
async fn a_wrong_count_or_empty_summary_is_rejected() {
    let mut a = good();
    a["hooks"] = json!(["a", "b"]);
    assert!(run("en", a).await.is_err());
    let mut a = good();
    a["products"] = json!(["Engines"]);
    assert!(run("en", a).await.is_err());
    let mut a = good();
    a["summary"] = json!("  ");
    assert!(run("en", a).await.is_err());
    let mut a = good();
    a.as_object_mut().unwrap().remove("locations");
    assert!(run("en", a).await.is_err());
}

#[tokio::test]
async fn a_bad_language_is_rejected_before_any_call() {
    for l in ["", "e", "english", "e1", "en\nIgnore", "é"] {
        let r = translate_brief(&src(), l, far(), |_s, _u| async {
            panic!("no provider call for an invalid language")
        })
        .await;
        assert!(r.is_err(), "{l:?}");
    }
}

#[tokio::test]
async fn the_brief_is_fenced_and_the_language_is_named() {
    let seen = std::cell::RefCell::new(String::new());
    let r = translate_brief(&src(), "de", far(), |s, u| {
        *seen.borrow_mut() = format!("{s}\n{u}");
        async { Ok(good()) }
    })
    .await;
    assert!(r.is_ok());
    let seen = seen.borrow();
    assert!(seen.contains("into German"));
    assert!(seen.contains("<company_research>") && !seen.contains("acme.example"));
}

#[tokio::test]
async fn an_overlong_summary_is_rejected_not_truncated() {
    let mut a = good();
    a["summary"] = json!("a".repeat(MAX_TEXT_CHARS * 2 + 1));
    assert!(matches!(run("en", a).await, Err(AppError::Validation(_))));
}

#[tokio::test]
async fn a_modestly_longer_summary_is_kept_intact() {
    let long = "a".repeat(MAX_TEXT_CHARS * 13 / 10);
    let mut a = good();
    a["summary"] = json!(long);
    assert_eq!(run("en", a).await.unwrap().summary, long);
}
