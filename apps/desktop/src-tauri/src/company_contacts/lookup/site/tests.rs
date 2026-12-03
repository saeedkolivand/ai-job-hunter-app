use super::*;

fn digest_all(pages: Vec<crawl::Page>) -> (Vec<PageText>, Vec<Url>) {
    digest(pages, &|_| false)
}

fn page(url: &str, html: &str) -> crawl::Page {
    crawl::Page {
        url: Url::parse(url).unwrap(),
        html: html.to_string(),
        news: false,
    }
}

#[test]
fn digest_keeps_capped_visible_text_and_links_of_any_host() {
    let long = "word ".repeat(5_000);
    let (texts, links) = digest_all(vec![
        page(
            "https://acme.example/",
            r#"<body><script>var x = 1;</script><h1>Acme builds rockets</h1>
               <a href="/jobs">Jobs</a><a href="https://github.com/acme-corp">Code</a></body>"#,
        ),
        page(
            "https://acme.example/about",
            &format!(r#"<p>{long}</p><a href="/jobs">Jobs again</a>"#),
        ),
    ]);
    assert_eq!(texts.len(), 2);
    assert!(texts[0].text.contains("Acme builds rockets") && !texts[0].text.contains("var x"));
    assert!(texts[1].text.chars().count() <= PAGE_TEXT_CAP);
    let urls: Vec<&str> = links.iter().map(Url::as_str).collect();
    assert_eq!(
        urls,
        ["https://acme.example/jobs", "https://github.com/acme-corp"],
        "off-site links are kept, a repeated link once"
    );
}

#[test]
fn digest_bounds_the_link_count() {
    let anchors: String = (0..MAX_LINKS + 50)
        .map(|i| format!(r#"<a href="https://x{i}.example/">x</a>"#))
        .collect();
    let (_, links) = digest_all(vec![page("https://acme.example/", &anchors)]);
    assert_eq!(links.len(), MAX_LINKS);
}

#[test]
fn wanted_links_survive_a_link_farm_and_news_page_links_are_never_kept() {
    let farm: String = (0..MAX_LINKS + 50)
        .map(|i| format!(r#"<a href="/p{i}">x</a>"#))
        .collect();
    let home = format!(
        r#"{farm}<a href="https://boards.greenhouse.io/acme">Jobs</a><a href="https://github.com/acme">GH</a>"#
    );
    let keep = |u: &Url| matches!(u.host_str(), Some("boards.greenhouse.io" | "github.com"));
    let (texts, links) = digest(
        vec![
            page("https://acme.example/", &home),
            page(
                "https://acme.example/blog",
                r#"<a href="https://github.com/guest-org">guest</a>"#,
            ),
        ],
        &keep,
    );
    assert_eq!(texts.len(), 2, "the news page is still read for text");
    let urls: Vec<&str> = links.iter().map(Url::as_str).collect();
    assert!(urls.contains(&"https://boards.greenhouse.io/acme"));
    assert!(urls.contains(&"https://github.com/acme"));
    assert!(!urls.contains(&"https://github.com/guest-org"));
    assert_eq!(links.len(), MAX_LINKS + 2);
}

#[test]
fn a_news_page_picked_by_label_has_its_links_dropped() {
    let mut news = page(
        "https://acme.example/aktuelles",
        r#"<a href="https://github.com/guest-org">guest</a>"#,
    );
    news.news = true;
    let (texts, links) = digest_all(vec![news]);
    assert_eq!(texts.len(), 1, "still read for text");
    assert!(links.is_empty(), "a label-picked news page is untrusted");
}

#[test]
fn html_lang_is_the_lowercase_primary_subtag_or_none() {
    let lang = |h: &str| html_lang(h);
    assert_eq!(
        lang(r#"<html lang="de-DE"><body>x</body></html>"#).as_deref(),
        Some("de")
    );
    assert_eq!(
        lang(r#"<html lang=" EN_us "><body></body></html>"#).as_deref(),
        Some("en")
    );
    assert_eq!(lang("<html><body>x</body></html>"), None);
    assert_eq!(lang(r#"<html lang="x-default"><body></body></html>"#), None);
    assert_eq!(lang(r#"<html lang="<script>"><body></body></html>"#), None);
    let gitlab = include_str!("../../research/fixtures/careers_gitlab.html");
    assert_eq!(lang(gitlab).as_deref(), Some("en"));
}
