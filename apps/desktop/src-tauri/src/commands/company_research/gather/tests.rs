use super::*;
use crate::error::AppError;

fn codes(w: &[Warning]) -> Vec<W> {
    w.iter().map(|w| w.code).collect()
}

#[tokio::test(start_paused = true)]
async fn a_source_over_its_budget_is_cut_off_with_a_timeout_warning_and_a_default() {
    let (value, warnings) = bounded::<Option<u8>>("GDELT", async {
        tokio::time::sleep(SOURCE_BUDGET * 2).await;
        (Some(1), Vec::new())
    })
    .await;
    assert_eq!(value, None);
    assert_eq!(codes(&warnings), [W::SourceTimedOut]);
    assert_eq!(warnings[0].source.as_deref(), Some("GDELT"));
}

#[tokio::test(start_paused = true)]
async fn a_source_within_its_budget_passes_through_untouched() {
    let (v, w) = bounded("x", async { (vec![1, 2], Vec::new()) }).await;
    assert_eq!(v, [1, 2]);
    assert!(w.is_empty());
}

#[test]
fn stage_error_arms_become_typed_warnings_with_the_right_source() {
    let (n, w) = news_outcome(Err(FetchError::Status(429)));
    assert!(n.is_empty());
    assert_eq!(
        (w[0].code, w[0].source.as_deref()),
        (W::RateLimited, Some("GDELT"))
    );

    let (g, w) = github_outcome(Err(FetchError::Status(403)));
    assert!(g.is_none());
    assert_eq!(
        (w[0].code, w[0].source.as_deref()),
        (W::RateLimited, Some("GitHub"))
    );
    let (_, w) = github_outcome(Err(FetchError::Other("connection reset".into())));
    assert_eq!(
        (w[0].code, w[0].detail.as_deref()),
        (W::SourceFailed, Some("connection reset"))
    );
    assert_eq!(
        github_outcome(Ok(None)),
        (None, Vec::new()),
        "a non-org link is silent"
    );

    let (r, w) = roles_outcome("greenhouse", Err(AppError::Network("HTTP 500".into())));
    assert!(r.is_none());
    assert_eq!(
        (w[0].code, w[0].source.as_deref(), w[0].detail.as_deref()),
        (W::SourceFailed, Some("greenhouse"), Some("HTTP 500"))
    );
    assert_eq!(news_outcome(Ok(Vec::new())), (Vec::new(), Vec::new()));
}

fn u(s: &str) -> Url {
    Url::parse(s).unwrap()
}

#[test]
fn wikidata_is_only_asked_for_a_bare_domain_website() {
    assert_eq!(
        facts_domain(&u("https://www.acme.example/")).as_deref(),
        Some("acme.example")
    );
    assert_eq!(
        facts_domain(&u("https://acme.example")).as_deref(),
        Some("acme.example")
    );
    assert_eq!(facts_domain(&u("https://jobs.lever.co/acme")), None);
    assert_eq!(facts_domain(&u("https://acme.example/?page_id=2")), None);
}

#[test]
fn a_press_page_linking_a_foreign_org_and_board_is_not_taken_for_the_company() {
    let who = Identity::new("Acme GmbH", &u("https://acme.example/"));
    let links = [
        u("https://github.com/partner-co"),
        u("https://boards.greenhouse.io/partner-co/jobs/1"),
        u("https://github.com/acme-corp"),
        u("https://jobs.lever.co/acme"),
    ];
    let login = github::org_login(&links, |l| who.accepts(l));
    assert_eq!(login.as_deref(), Some("acme-corp"));
    let (board, _) = roles::find_board(&links, |s| who.accepts(s)).unwrap();
    assert_eq!((board.ats.as_str(), board.slug.as_str()), ("lever", "acme"));
    // Only foreign accounts: nothing is attributed to the company.
    let foreign = &links[..2];
    assert_eq!(github::org_login(foreign, |l| who.accepts(l)), None);
    assert!(roles::find_board(foreign, |s| who.accepts(s)).is_none());
}

#[test]
fn job_board_and_github_links_are_the_ones_kept_through_the_link_cap() {
    assert!(keep_link(&u("https://boards.greenhouse.io/acme")));
    assert!(keep_link(&u("https://github.com/acme")));
    assert!(!keep_link(&u("https://github.com/features")));
    assert!(!keep_link(&u("https://acme.example/jobs")));
}
