//! What company research reads off one site: the contact-lookup crawl (same
//! host, robots.txt, same caps) plus ONE blog / news / press page, reduced to
//! capped visible text per page and the links found on the pages.

use std::collections::HashSet;
use std::time::Instant;

use reqwest::Url;

use super::extract::PageText;
use super::warning::LookupWarning;
use super::{crawl, dom, links};

/// Visible text kept per page (the prompt budget; same figure as the contact lookup).
const PAGE_TEXT_CAP: usize = 8 * 1024;
/// Distinct ordinary links kept across all pages of one crawl.
const MAX_LINKS: usize = 500;
/// Distinct links the caller marked as wanted (job boards, GitHub) that are kept
/// even when ordinary links already hit [`MAX_LINKS`]: a link farm of 500
/// internal URLs must not push the careers link out.
const MAX_KEPT_LINKS: usize = 200;

pub(crate) struct Site {
    pub pages: Vec<PageText>,
    /// Every http(s) link on the home and other non-news pages (any host). The
    /// blog / news / press page is read for text only: its links are the ones
    /// anyone can plant (guest posts, comments), so they never name a board or org.
    pub links: Vec<Url>,
    pub warnings: Vec<LookupWarning>,
    /// Primary language subtag of the home page's `<html lang>` (`de` for `de-DE`).
    pub lang: Option<String>,
}

/// Lowercase primary subtag of `<html lang>`, only when it is 2-3 ASCII letters.
pub(crate) fn html_lang(html: &str) -> Option<String> {
    let doc = dom::parse(html);
    let raw = doc.root_element().value().attr("lang")?;
    let tag = raw.trim().split(['-', '_']).next()?.to_ascii_lowercase();
    ((2..=3).contains(&tag.len()) && tag.bytes().all(|b| b.is_ascii_lowercase())).then_some(tag)
}

/// Parsing untrusted HTML is CPU work: kept off the async workers by the caller.
fn digest(pages: Vec<crawl::Page>, keep: &dyn Fn(&Url) -> bool) -> (Vec<PageText>, Vec<Url>) {
    let (mut texts, mut found) = (Vec::new(), Vec::new());
    let (mut seen, mut ordinary, mut kept) = (HashSet::new(), 0, 0);
    for page in pages {
        let text: String = dom::visible_text(&dom::parse(&page.html))
            .chars()
            .take(PAGE_TEXT_CAP)
            .collect();
        texts.push(PageText {
            url: page.url.to_string(),
            text,
        });
        if page.news || links::is_news_page(&page.url) {
            continue;
        }
        for (url, _) in links::anchors(&page.url, &page.html) {
            let wanted = keep(&url);
            let (count, cap) = if wanted {
                (&mut kept, MAX_KEPT_LINKS)
            } else {
                (&mut ordinary, MAX_LINKS)
            };
            if *count < cap && seen.insert(url.as_str().to_string()) {
                *count += 1;
                found.push(url);
            }
        }
    }
    (texts, found)
}

/// Crawl `start` until `deadline`; `keep` marks the off-site links worth always
/// keeping. Never fails: problems are warnings.
pub(crate) async fn crawl_site(
    start: &Url,
    deadline: Instant,
    keep: impl Fn(&Url) -> bool + Send + 'static,
) -> Site {
    let crawled = crawl::crawl_with_news(start, deadline).await;
    let (pages, links, lang) = tokio::task::spawn_blocking(move || {
        let lang = crawled.pages.first().and_then(|p| html_lang(&p.html));
        let (pages, links) = digest(crawled.pages, &keep);
        (pages, links, lang)
    })
    .await
    .unwrap_or_default();
    Site {
        pages,
        links,
        warnings: crawled.warnings,
        lang,
    }
}

#[cfg(test)]
mod tests;
