//! Polite, sequential crawl of one company website: the homepage plus up to
//! five same-site pages that look like contact / imprint / team / careers pages.
//!
//! Safety: every request goes through [`get_guarded_following_redirects`]
//! (scheme check, DNS resolution validated against private/loopback/link-local
//! ranges, connection pinned to the validated IPs, every redirect hop
//! re-validated). Bodies are capped, non-HTML is skipped, `robots.txt`
//! (`User-agent: *` group) is honoured, nothing is retried.

use std::time::Duration;

use reqwest::Url;
use scraper::{Html, Selector};

use crate::error::{AppError, AppResult};
use crate::net::http::{get_guarded_following_redirects, read_text_capped};

/// Homepage + up to five more.
pub(crate) const MAX_PAGES: usize = 6;
const PAGE_TIMEOUT: Duration = Duration::from_secs(10);
const BODY_CAP: usize = 1024 * 1024;
const MAX_HOPS: u8 = 3;

/// Keyword groups, best (lowest rank) first. Matched against the lowercased,
/// percent-decoded link path and the anchor text.
const RANKS: &[&[&str]] = &[
    &["impressum", "imprint"],
    &["contact", "kontakt"],
    &["legal", "about", "ueber-uns", "über-uns", "team", "people"],
    &["careers", "karriere", "jobs"],
];

const NON_HTML_EXT: &[&str] = &[
    "pdf", "jpg", "jpeg", "png", "gif", "svg", "webp", "zip", "doc", "docx", "xls", "xlsx", "mp4",
    "mp3", "css", "js", "xml", "ico",
];

pub(crate) struct Page {
    pub url: Url,
    pub html: String,
}

pub(crate) struct Crawl {
    pub pages: Vec<Page>,
    pub warnings: Vec<String>,
}

/// Host without a leading `www.`, lowercased: the "same site" key.
pub(crate) fn host_key(u: &Url) -> String {
    let h = u.host_str().unwrap_or_default().to_ascii_lowercase();
    h.strip_prefix("www.").unwrap_or(&h).to_string()
}

fn same_site(a: &Url, b: &Url) -> bool {
    host_key(a) == host_key(b)
}

fn link_rank(path: &str, text: &str) -> Option<usize> {
    let path = path.to_ascii_lowercase().replace("%c3%bc", "ü");
    let text = text.to_lowercase();
    RANKS
        .iter()
        .position(|kws| kws.iter().any(|k| path.contains(k) || text.contains(k)))
}

fn path_and_query(u: &Url) -> String {
    match u.query() {
        Some(q) => format!("{}?{q}", u.path()),
        None => u.path().to_string(),
    }
}

/// Same-site links on `base`'s page worth visiting, best first, at most
/// `MAX_PAGES - 1`, deduplicated, never `base` itself.
pub(crate) fn pick_links(base: &Url, html: &str) -> Vec<Url> {
    let doc = Html::parse_document(html);
    let sel = Selector::parse("a[href]").expect("static selector");
    let mut ranked: Vec<(usize, usize, Url)> = Vec::new();
    for (idx, a) in doc.select(&sel).enumerate() {
        let Some(href) = a.value().attr("href").map(str::trim) else {
            continue;
        };
        let Ok(mut url) = base.join(href) else {
            continue;
        };
        url.set_fragment(None);
        let ext = url
            .path()
            .rsplit_once('.')
            .map(|(_, e)| e.to_ascii_lowercase());
        if !matches!(url.scheme(), "http" | "https")
            || !same_site(&url, base)
            || ext.is_some_and(|e| NON_HTML_EXT.contains(&e.as_str()))
        {
            continue;
        }
        let text: String = a.text().collect();
        let Some(rank) = link_rank(url.path(), &text) else {
            continue;
        };
        let key = |u: &Url| u.path().trim_end_matches('/').to_string();
        if key(&url) == key(base) || ranked.iter().any(|(_, _, u)| key(u) == key(&url)) {
            continue;
        }
        ranked.push((rank, idx, url));
    }
    ranked.sort_by_key(|(rank, idx, _)| (*rank, *idx));
    ranked
        .into_iter()
        .take(MAX_PAGES - 1)
        .map(|(_, _, u)| u)
        .collect()
}

/// Minimal RFC 9309 check for the `*` group: longest matching `Allow`/`Disallow`
/// prefix wins, `Allow` wins ties, no match means allowed.
pub(crate) fn robots_allows(robots: &str, path: &str) -> bool {
    let (mut in_star, mut prev_ua) = (false, false);
    let mut best: Option<(usize, bool)> = None;
    for line in robots.lines() {
        let line = line.split('#').next().unwrap_or_default().trim();
        let Some((key, val)) = line.split_once(':') else {
            continue;
        };
        let (key, val) = (key.trim().to_ascii_lowercase(), val.trim());
        match key.as_str() {
            "user-agent" => {
                if !prev_ua {
                    in_star = false;
                }
                in_star |= val == "*";
                prev_ua = true;
            }
            "allow" | "disallow" => {
                prev_ua = false;
                let allow = key == "allow";
                let wins = best
                    .is_none_or(|(len, a)| val.len() > len || (val.len() == len && allow && !a));
                if in_star && !val.is_empty() && path.starts_with(val) && wins {
                    best = Some((val.len(), allow));
                }
            }
            _ => {}
        }
    }
    best.is_none_or(|(_, allow)| allow)
}

/// GET one HTML page within the per-page budget. `Err` is a short, URL-free reason.
async fn fetch_html(url: &Url) -> AppResult<(Url, String)> {
    let fut = async {
        let resp = get_guarded_following_redirects(url.as_str(), MAX_HOPS).await?;
        let final_url = resp.url().clone();
        if !resp.status().is_success() {
            return Err(AppError::Network(format!(
                "HTTP {}",
                resp.status().as_u16()
            )));
        }
        let ct = resp
            .headers()
            .get(reqwest::header::CONTENT_TYPE)
            .and_then(|v| v.to_str().ok())
            .map(str::to_ascii_lowercase);
        if ct.is_some_and(|ct| !ct.contains("html")) {
            return Err(AppError::Validation("not an HTML page".into()));
        }
        let body = read_text_capped(resp, BODY_CAP).await?;
        Ok((final_url, body))
    };
    tokio::time::timeout(PAGE_TIMEOUT, fut)
        .await
        .map_err(|_| AppError::Timeout("timed out".into()))?
}

/// `Some(body)` when robots.txt was read or is absent (4xx = allow all);
/// `None` when it could not be read (5xx / network): RFC 9309 says assume disallow.
async fn fetch_robots(start: &Url) -> Option<String> {
    let mut robots = start.clone();
    robots.set_path("/robots.txt");
    robots.set_query(None);
    robots.set_fragment(None);
    match fetch_robots_body(&robots).await {
        Ok(body) => Some(body),
        Err(RobotsError::Missing) => Some(String::new()),
        Err(RobotsError::Unreachable) => None,
    }
}

enum RobotsError {
    Missing,
    Unreachable,
}

async fn fetch_robots_body(url: &Url) -> Result<String, RobotsError> {
    let fut = async {
        let resp = get_guarded_following_redirects(url.as_str(), MAX_HOPS)
            .await
            .map_err(|_| RobotsError::Unreachable)?;
        let status = resp.status();
        if status.is_client_error() {
            return Err(RobotsError::Missing);
        }
        if !status.is_success() {
            return Err(RobotsError::Unreachable);
        }
        read_text_capped(resp, BODY_CAP)
            .await
            .map_err(|_| RobotsError::Unreachable)
    };
    tokio::time::timeout(PAGE_TIMEOUT, fut)
        .await
        .map_err(|_| RobotsError::Unreachable)?
}

/// Crawl `start` and the best same-site contact-like pages. Never errors: any
/// problem becomes a warning and the pages gathered so far are returned.
pub(crate) async fn crawl(start: &Url) -> Crawl {
    let mut out = Crawl {
        pages: Vec::new(),
        warnings: Vec::new(),
    };
    let Some(robots) = fetch_robots(start).await else {
        out.warnings
            .push("robots.txt could not be read; the website was not visited".into());
        return out;
    };
    if !robots_allows(&robots, &path_and_query(start)) {
        out.warnings
            .push("robots.txt disallows this website".into());
        return out;
    }
    let (home_url, home_html) = match fetch_html(start).await {
        Ok(p) => p,
        Err(e) => {
            out.warnings
                .push(format!("Could not fetch the website: {e}"));
            return out;
        }
    };
    if !same_site(&home_url, start) {
        out.warnings
            .push("The website redirects to a different site; not followed".into());
        return out;
    }
    let links = pick_links(&home_url, &home_html);
    out.pages.push(Page {
        url: home_url,
        html: home_html,
    });
    for link in links {
        if !robots_allows(&robots, &path_and_query(&link)) {
            out.warnings
                .push(format!("robots.txt disallows {}", link.path()));
            continue;
        }
        match fetch_html(&link).await {
            Ok((url, html)) if same_site(&url, start) => out.pages.push(Page { url, html }),
            Ok(_) => out
                .warnings
                .push(format!("{} redirected off-site; skipped", link.path())),
            Err(e) => out.warnings.push(format!("{}: {e}", link.path())),
        }
    }
    out
}

#[cfg(test)]
mod tests;
