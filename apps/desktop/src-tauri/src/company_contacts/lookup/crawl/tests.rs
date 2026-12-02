use super::*;

fn u(s: &str) -> Url {
    Url::parse(s).unwrap()
}

fn far() -> Instant {
    Instant::now() + Duration::from_secs(30)
}

#[test]
fn only_web_ports_are_fetchable() {
    for ok in [
        "http://acme.de/",
        "https://acme.de/",
        "http://acme.de:8080/",
        "https://acme.de:8443/",
        "http://acme.de:80/",
    ] {
        assert!(port_allowed(&u(ok)), "{ok}");
    }
    for bad in [
        "http://acme.de:22/",
        "https://acme.de:6379/",
        "http://acme.de:3000/",
    ] {
        assert!(!port_allowed(&u(bad)), "{bad}");
    }
}

#[test]
fn content_type_filter() {
    assert!(accept_content_type(None));
    assert!(accept_content_type(Some("text/html; charset=utf-8")));
    assert!(accept_content_type(Some("application/xhtml+xml")));
    assert!(accept_content_type(Some("TEXT/HTML")));
    for bad in [
        "application/pdf",
        "image/png",
        "application/json",
        "text/plain",
    ] {
        assert!(!accept_content_type(Some(bad)), "{bad}");
    }
}

#[tokio::test]
async fn ssrf_targets_are_refused_without_visiting_anything() {
    for target in [
        "http://127.0.0.1/",
        "http://10.0.0.1/",
        "http://[::1]/",
        "http://169.254.169.254/",
    ] {
        let ip: std::net::IpAddr = u(target)
            .host_str()
            .unwrap()
            .trim_matches(['[', ']'])
            .parse()
            .unwrap();
        // The guard runs inside `get_guarded`, before any request is sent.
        assert!(!crate::net::ssrf::is_safe_ip(ip), "{target}");
        let out = crawl(&u(target), far()).await;
        assert!(out.pages.is_empty(), "{target}");
        assert_eq!(out.warnings.len(), 1, "{target}");
    }
}

#[tokio::test]
async fn disallowed_port_is_a_warning_and_no_fetch() {
    let out = crawl(&u("http://127.0.0.1:6379/"), far()).await;
    assert!(out.pages.is_empty());
    assert_eq!(
        out.warnings,
        [LookupWarning::new(W::PortNotAllowed).source("127.0.0.1/")]
    );
}

#[tokio::test]
async fn expired_deadline_reports_the_time_budget() {
    let out = crawl(&u("https://acme.de/"), Instant::now()).await;
    assert!(out.pages.is_empty());
    assert_eq!(
        out.warnings,
        [LookupWarning::new(W::TimeBudget).detail("0")]
    );
}

#[tokio::test]
async fn redirect_targets_are_gated_by_site_and_robots_before_any_request() {
    let start = u("https://acme.de/");
    let mut robots = Robots::default();
    robots.0.insert(
        start.origin().ascii_serialization(),
        Some(
            "User-agent: *
Disallow: /private
Disallow: /*?secret"
                .into(),
        ),
    );
    let t = Duration::from_secs(5);
    let ok = gate_redirect(&u("https://acme.de/kontakt"), &start, &mut robots, t).await;
    assert!(ok.is_ok());
    for blocked in [
        "https://acme.de/private",
        "https://acme.de/kontakt?secret=1",
        "https://evil.com/kontakt",
    ] {
        let r = gate_redirect(&u(blocked), &start, &mut robots, t).await;
        assert!(r.is_err(), "{blocked}");
    }
}
