//! `gdelt.json` is a REAL capture of the API for `"Zalando"` (2026-12-03,
//! maxrecords=5, timespan=6m).

use super::*;

fn real() -> Response {
    serde_json::from_str(include_str!("../fixtures/gdelt.json")).unwrap()
}

#[test]
fn maps_the_real_response() {
    let news = map(real(), "Zalando SE");
    assert!(!news.is_empty() && news.len() <= KEEP);
    let first = &news[0];
    assert_eq!(first.domain, "di.se");
    assert_eq!(first.date, "2026-10-15");
    assert!(first.url.starts_with("https://www.di.se/"));
    assert!(news
        .iter()
        .all(|n| n.title.to_lowercase().contains("zalando")));
}

#[test]
fn a_company_name_matches_whole_tokens_only() {
    let titles = ["Sapphire market grows", "SAP shares rise", "Das SAP-Update"];
    let article = |t: &str| Article {
        url: "https://a.example/1".into(),
        title: t.into(),
        seendate: String::new(),
        domain: "a.example".into(),
    };
    let resp = Response {
        articles: titles.iter().map(|t| article(t)).collect(),
    };
    let kept: Vec<String> = map(resp, "SAP SE").into_iter().map(|n| n.title).collect();
    assert_eq!(kept, ["SAP shares rise", "Das SAP-Update"]);
}

#[test]
fn drops_articles_that_do_not_name_the_company_in_the_title() {
    let resp = Response {
        articles: vec![
            Article {
                url: "https://a.example/1".into(),
                title: "Apple shares rise".into(),
                seendate: "20261001T000000Z".into(),
                domain: "a.example".into(),
            },
            Article {
                url: "https://a.example/2".into(),
                title: "Zalando grows".into(),
                seendate: "garbage".into(),
                domain: "a.example".into(),
            },
        ],
    };
    let news = map(resp, "Zalando");
    assert_eq!(news.len(), 1);
    assert_eq!(news[0].date, "");
}

#[test]
fn an_empty_object_is_no_news() {
    let resp: Response = serde_json::from_str("{}").unwrap();
    assert!(map(resp, "Zalando").is_empty());
}

#[test]
fn the_phrase_cannot_break_out_of_its_quotes() {
    assert_eq!(phrase("  Acme GmbH ").as_deref(), Some("\"Acme GmbH\""));
    assert_eq!(phrase("Ac\"me OR x"), None);
    assert_eq!(phrase("ab"), None);
}
