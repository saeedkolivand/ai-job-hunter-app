//! Automation never spends an AI note on a job the user cannot take (#1682).

use std::collections::HashSet;

use crate::autopilot::tests::support::found_job_full;
use crate::autopilot_helpers::skip_language_flagged;
use crate::language_req::JobLanguages;

fn job(url: &str, description: &str) -> crate::autopilot::FoundJob {
    let mut j = found_job_full(url, "Engineer", "Acme", 1);
    j.description = Some(description.into());
    j.languages = Some(JobLanguages::detected("Engineer", description));
    j
}

fn key(j: &crate::autopilot::FoundJob) -> String {
    crate::scraping::boards::common::canonical_job_key(&j.url, &j.title, &j.company)
}

#[test]
fn only_jobs_requiring_an_unspoken_language_are_skipped() {
    let german = job("https://x.example.com/1", "Fließend Deutsch erforderlich.");
    let nice = {
        let mut j = job("https://x.example.com/2", "German is a plus.");
        j.company = "Other".into();
        j
    };
    let mut skipped = HashSet::new();
    skip_language_flagged(
        &mut skipped,
        &[german.clone(), nice.clone()],
        &["en".to_string()],
    );
    assert!(skipped.contains(&key(&german)));
    assert!(!skipped.contains(&key(&nice)));

    let mut off = HashSet::new();
    skip_language_flagged(&mut off, std::slice::from_ref(&german), &[]);
    assert!(off.is_empty(), "empty preference = filter off");
    skip_language_flagged(&mut off, std::slice::from_ref(&german), &["de".to_string()]);
    assert!(
        off.is_empty(),
        "a language the user speaks is never skipped"
    );
}
