//! Polite, sequential crawl of one company website: the homepage plus up to
//! five same-site pages that look like contact / imprint / team / careers pages.
//!
//! Safety: every request goes through [`get_guarded`] (scheme check, DNS
//! resolution validated against private/loopback/link-local ranges, connection
//! pinned to the validated IPs); redirects are followed here hop by hop so each
//! hop is re-validated AND port-checked. Only ports 80/443/8080/8443 are
//! fetched. Bodies are capped, non-HTML is skipped, `robots.txt` (`User-agent: *`
//! group, per host, checked for every redirect hop before it is fetched) is honoured,
//! nothing is retried and the whole crawl stops at a deadline.

use std::collections::HashMap;
use std::time::{Duration, Instant};

use reqwest::Url;

use super::links::{pick_links, pick_news_link, same_site};
use super::robots::{robots_allows, robots_policy_from_status};
use super::warning::{LookupWarning, LookupWarningCode as W};
use crate::error::{AppError, AppResult};
use crate::net::http::{get_guarded, read_text_capped};

const PAGE_TIMEOUT: Duration = Duration::from_secs(10);
const BODY_CAP: usize = 1024 * 1024;
const MAX_HOPS: u8 = 3;
const ALLOWED_PORTS: [u16; 4] = [80, 443, 8080, 8443];

pub(crate) struct Page {
    pub url: Url,
    pub html: String,
    /// The blog / news / press page the crawl picked (by path OR label, kept
    /// through redirects): its links are never trusted.
    pub news: bool,
}

pub(crate) struct Crawl {
    pub pages: Vec<Page>,
    pub warnings: Vec<LookupWarning>,
}

/// Only the web's ordinary ports: a company link must not make us poke
/// databases, admin consoles or other services.
pub(crate) fn port_allowed(u: &Url) -> bool {
    u.port_or_known_default()
        .is_some_and(|p| ALLOWED_PORTS.contains(&p))
}

/// Whether a `Content-Type` header value is worth reading as a page.
/// An absent header is accepted; anything that is not (X)HTML is skipped.
pub(crate) fn accept_content_type(ct: Option<&str>) -> bool {
    ct.is_none_or(|c| c.to_ascii_lowercase().contains("html"))
}

enum Hop {
    Done(reqwest::Response),
    Next(Url),
}

/// One validated (port + SSRF) GET; a redirect with a usable `Location` is
/// returned as the next URL instead of being fetched.
async fn hop(cur: &Url) -> AppResult<Hop> {
    if !port_allowed(cur) {
        return Err(AppError::Validation("port not allowed".into()));
    }
    let res = get_guarded(cur.as_str()).await?;
    if !res.status().is_redirection() {
        return Ok(Hop::Done(res));
    }
    let next = res
        .headers()
        .get(reqwest::header::LOCATION)
        .and_then(|v| v.to_str().ok())
        .and_then(|loc| cur.join(loc).ok());
    Ok(next.map_or(Hop::Done(res), Hop::Next))
}

/// GET following up to `MAX_HOPS` redirects, validating (SSRF + port) each hop.
/// For robots.txt, which has no crawl policy of its own.
async fn get_hops(url: &Url) -> AppResult<reqwest::Response> {
    let mut cur = url.clone();
    for _ in 0..=MAX_HOPS {
        match hop(&cur).await? {
            Hop::Done(res) => return Ok(res),
            Hop::Next(n) => cur = n,
        }
    }
    Err(AppError::Network("too many redirects".into()))
}

/// A redirect target is fetched only when it stays on `start`'s site and its
/// robots.txt allows its path + query: checked BEFORE the GET is sent.
async fn gate_redirect(
    next: &Url,
    start: &Url,
    robots: &mut Robots,
    timeout: Duration,
) -> AppResult<()> {
    if !same_site(next, start) {
        return Err(AppError::Validation("redirected off-site".into()));
    }
    match robots.check(next, timeout).await {
        Verdict::Allowed => Ok(()),
        _ => Err(AppError::Validation(
            "robots.txt disallows the redirect target".into(),
        )),
    }
}

/// GET one HTML page within `timeout`, gating every redirect hop. `Err` is a
/// short, URL-free reason.
async fn fetch_html(
    url: &Url,
    start: &Url,
    robots: &mut Robots,
    timeout: Duration,
) -> AppResult<(Url, String)> {
    let fut = async {
        let mut cur = url.clone();
        let mut hops = 0;
        let resp = loop {
            match hop(&cur).await? {
                Hop::Done(res) => break res,
                Hop::Next(n) if hops < MAX_HOPS => {
                    gate_redirect(&n, start, robots, timeout).await?;
                    (cur, hops) = (n, hops + 1);
                }
                Hop::Next(_) => return Err(AppError::Network("too many redirects".into())),
            }
        };
        let final_url = cur;
        if !resp.status().is_success() {
            return Err(AppError::Network(format!(
                "HTTP {}",
                resp.status().as_u16()
            )));
        }
        let ct = resp
            .headers()
            .get(reqwest::header::CONTENT_TYPE)
            .and_then(|v| v.to_str().ok());
        if !accept_content_type(ct) {
            return Err(AppError::Validation("not an HTML page".into()));
        }
        let body = read_text_capped(resp, BODY_CAP).await?;
        Ok((final_url, body))
    };
    tokio::time::timeout(timeout, fut)
        .await
        .map_err(|_| AppError::Timeout("timed out".into()))?
}

/// The robots.txt rules of `origin_url`'s host, `None` when unreadable (assume
/// disallow, RFC 9309).
async fn fetch_robots(origin_url: &Url, timeout: Duration) -> Option<String> {
    let mut robots = origin_url.clone();
    robots.set_path("/robots.txt");
    robots.set_query(None);
    robots.set_fragment(None);
    let fut = async {
        let resp = get_hops(&robots).await.ok()?;
        let status = resp.status().as_u16();
        let body = if (200..300).contains(&status) {
            read_text_capped(resp, BODY_CAP).await.ok()
        } else {
            None
        };
        robots_policy_from_status(status, body.as_deref())
    };
    tokio::time::timeout(timeout, fut).await.ok().flatten()
}

fn path_and_query(u: &Url) -> String {
    match u.query() {
        Some(q) => format!("{}?{q}", u.path()),
        None => u.path().to_string(),
    }
}

enum Verdict {
    Allowed,
    Disallowed,
    Unreadable,
}

/// robots.txt per origin, fetched at most once per crawl.
#[derive(Default)]
struct Robots(HashMap<String, Option<String>>);

impl Robots {
    async fn check(&mut self, url: &Url, timeout: Duration) -> Verdict {
        let origin = url.origin().ascii_serialization();
        if !self.0.contains_key(&origin) {
            let rules = fetch_robots(url, timeout).await;
            self.0.insert(origin.clone(), rules);
        }
        match &self.0[&origin] {
            None => Verdict::Unreadable,
            Some(r) if robots_allows(r, &path_and_query(url)) => Verdict::Allowed,
            Some(_) => Verdict::Disallowed,
        }
    }
}

enum Skip {
    Budget,
    Msg(LookupWarning),
}

/// Fetch one page of `start`'s site: ports, deadline, robots (for the URL and
/// every redirect hop, before it is requested) and same-site are all enforced. `what` names the page in warnings.
async fn visit(
    url: &Url,
    start: &Url,
    what: &str,
    robots: &mut Robots,
    deadline: Instant,
) -> Result<Page, Skip> {
    let budget = || {
        deadline
            .saturating_duration_since(Instant::now())
            .min(PAGE_TIMEOUT)
    };
    if !port_allowed(url) {
        return Err(Skip::Msg(
            LookupWarning::new(W::PortNotAllowed).source(what),
        ));
    }
    if budget().is_zero() {
        return Err(Skip::Budget);
    }
    match robots.check(url, budget()).await {
        Verdict::Allowed => {}
        Verdict::Disallowed => {
            return Err(Skip::Msg(
                LookupWarning::new(W::RobotsDisallowed).source(what),
            ))
        }
        Verdict::Unreadable => {
            return Err(Skip::Msg(
                LookupWarning::new(W::RobotsUnreadable).source(what),
            ))
        }
    }
    if budget().is_zero() {
        return Err(Skip::Budget);
    }
    let (final_url, html) = fetch_html(url, start, robots, budget())
        .await
        .map_err(|e| {
            Skip::Msg(
                LookupWarning::new(W::PageFailed)
                    .source(what)
                    .detail(e.to_string()),
            )
        })?;
    Ok(Page {
        url: final_url,
        html,
        news: false,
    })
}

/// Crawl `start` and the best same-site contact-like pages until `deadline`.
/// Never errors: any problem becomes a warning and the pages gathered so far
/// are returned.
pub(crate) async fn crawl(start: &Url, deadline: Instant) -> Crawl {
    crawl_with(start, deadline, false).await
}

/// [`crawl`] plus ONE same-site blog / news / press page (company research).
pub(crate) async fn crawl_with_news(start: &Url, deadline: Instant) -> Crawl {
    crawl_with(start, deadline, true).await
}

async fn crawl_with(start: &Url, deadline: Instant, news: bool) -> Crawl {
    let mut out = Crawl {
        pages: Vec::new(),
        warnings: Vec::new(),
    };
    let budget_warning = |n: usize| LookupWarning::new(W::TimeBudget).detail(n.to_string());
    let mut robots = Robots::default();
    let home_what = format!("{}{}", start.host_str().unwrap_or_default(), start.path());
    let home = match visit(start, start, &home_what, &mut robots, deadline).await {
        Ok(p) => p,
        Err(Skip::Budget) => {
            out.warnings.push(budget_warning(0));
            return out;
        }
        Err(Skip::Msg(m)) => {
            out.warnings.push(m);
            return out;
        }
    };
    let (base, html) = (home.url.clone(), home.html.clone());
    let (links, news_link) = tokio::task::spawn_blocking(move || {
        let mut links = pick_links(&base, &html);
        let extra = news.then(|| pick_news_link(&base, &html)).flatten();
        links.extend(extra.clone().filter(|n| !links.contains(n)));
        (links, extra)
    })
    .await
    .unwrap_or_default();
    out.pages.push(home);
    for link in links {
        let what = format!("{}{}", link.host_str().unwrap_or_default(), link.path());
        match visit(&link, start, &what, &mut robots, deadline).await {
            Ok(mut page) => {
                page.news = news_link.as_ref() == Some(&link);
                out.pages.push(page);
            }
            Err(Skip::Budget) => {
                out.warnings.push(budget_warning(out.pages.len()));
                break;
            }
            Err(Skip::Msg(m)) => out.warnings.push(m),
        }
    }
    out
}

#[cfg(test)]
mod tests;
