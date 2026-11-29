//! Skill gaps: the eligibility rule over applications and the keyword counting over their ads.

use serde_json::json;

use super::support::*;
use crate::applications::{Application, EVENT_SOURCE_EMAIL};
use crate::insights::{
    eligible_descriptions, skill_gaps, GapResume, SkillGap, MAX_GAP_ADS, MAX_GAP_AD_BYTES,
    MAX_GAP_KEYWORD_BYTES, MAX_SKILL_GAPS, MIN_GROUP_SAMPLE,
};

const JD_BACKEND: &str = "We are hiring a backend engineer. You will build services with \
    Kubernetes, Terraform and PostgreSQL, and you write clear documentation for the team.";
const RESUME: &str = "Backend engineer. Built services with PostgreSQL and wrote documentation.";

fn app(id: &str, status: &str, applied_at: Option<u64>, jd: &str) -> Application {
    serde_json::from_value(json!({
        "id": id, "status": status, "appliedAt": applied_at, "createdAt": 5, "updatedAt": 5,
        "jobUrl": "", "board": "indeed", "company": "Acme", "title": "Dev",
        "candidate": "J", "answers": [], "brief": "", "nextActionAt": null,
        "jobDescription": jd,
    }))
    .unwrap()
}

fn resume(text: &str) -> Option<GapResume<'_>> {
    Some(GapResume { text, locale: "en" })
}

fn gaps_of(jds: &[&str], r: &str) -> Vec<SkillGap> {
    skill_gaps(jds, resume(r)).gaps
}

fn count_of(gaps: &[SkillGap], keyword: &str) -> Option<u32> {
    gaps.iter().find(|g| g.keyword == keyword).map(|g| g.count)
}

#[test]
fn eligibility_is_rejected_ghosted_or_stale_applied_with_a_description() {
    let apps = vec![
        app("rejected", "rejected", Some(NOW - 5 * DAY), "rejected ad"),
        app("ghosted", "ghosted", Some(NOW - 5 * DAY), "ghosted ad"),
        app("stale", "applied", Some(NOW - 40 * DAY), "stale ad"),
        app("fresh", "applied", Some(NOW - 2 * DAY), "fresh ad"),
        app(
            "interview",
            "interviewing",
            Some(NOW - 5 * DAY),
            "interview ad",
        ),
        app(
            "withdrawn",
            "withdrawn",
            Some(NOW - 5 * DAY),
            "withdrawn ad",
        ),
        app("saved", "saved", None, "saved ad"),
        app("blank", "rejected", Some(NOW - 5 * DAY), "  \n "),
        app(
            "unreadable",
            "rejected",
            Some(NOW - 5 * DAY),
            "unreadable ad",
        ),
    ];
    let events = |id: &str| (id != "unreadable").then_some(&[][..]);
    assert_eq!(
        eligible_descriptions(&apps, events, NOW),
        vec!["rejected ad", "ghosted ad", "stale ad"]
    );
}

#[test]
fn an_unconfirmed_email_rejection_does_not_make_an_application_eligible() {
    let apps = vec![app("a", "rejected", Some(NOW - 5 * DAY), "an ad")];
    let suggestion = event("rejected", EVENT_SOURCE_EMAIL, false);
    // The status rests on an unreviewed email write, so it falls back to `applied`, which is
    // still inside the no-reply window here.
    let history = [suggestion];
    assert!(eligible_descriptions(&apps, |_| Some(&history[..]), NOW).is_empty());
}

#[test]
fn counts_the_ads_that_contain_a_keyword_the_resume_lacks() {
    let jds = vec![JD_BACKEND; MIN_GROUP_SAMPLE as usize];
    let report = skill_gaps(&jds, resume(RESUME));
    assert_eq!(report.sample, MIN_GROUP_SAMPLE);
    assert!(!report.resume_missing);
    assert!(report.enough_data);
    assert_eq!(count_of(&report.gaps, "kubernetes"), Some(MIN_GROUP_SAMPLE));
    assert_eq!(count_of(&report.gaps, "terraform"), Some(MIN_GROUP_SAMPLE));
    // The résumé has these, so they are not gaps.
    assert_eq!(count_of(&report.gaps, "postgresql"), None);
    assert_eq!(count_of(&report.gaps, "documentation"), None);
}

#[test]
fn sorts_by_count_desc_then_keyword_asc_and_drops_single_ad_keywords() {
    let mut jds = vec![JD_BACKEND; 3];
    jds.extend(vec![
        "Hiring a backend engineer who knows Terraform and Ansible.";
        2
    ]);
    jds.push("Hiring a backend engineer with Cassandra experience.");
    let gaps = gaps_of(&jds, "Backend engineer.");
    assert_eq!(count_of(&gaps, "terraform"), Some(5));
    assert_eq!(count_of(&gaps, "kubernetes"), Some(3));
    assert_eq!(count_of(&gaps, "ansible"), Some(2));
    // One ad only: not a pattern.
    assert_eq!(count_of(&gaps, "cassandra"), None);
    let order: Vec<_> = gaps.iter().map(|g| (g.count, g.keyword.as_str())).collect();
    let mut sorted = order.clone();
    sorted.sort_by(|a, b| b.0.cmp(&a.0).then(a.1.cmp(b.1)));
    assert_eq!(order, sorted);
}

#[test]
fn below_the_minimum_sample_the_list_is_empty() {
    let jds = vec![JD_BACKEND; MIN_GROUP_SAMPLE as usize - 1];
    let report = skill_gaps(&jds, resume(RESUME));
    assert_eq!(report.sample, MIN_GROUP_SAMPLE - 1);
    assert!(report.gaps.is_empty());
    assert!(!report.resume_missing);
    assert!(!report.enough_data);
}

#[test]
fn no_default_resume_is_reported_not_an_error() {
    let jds = vec![JD_BACKEND; 10];
    for missing in [None, resume("   ")] {
        let report = skill_gaps(&jds, missing);
        assert!(report.resume_missing);
        assert_eq!(report.sample, 0);
        assert!(report.gaps.is_empty());
    }
}

#[test]
fn a_garbled_ad_counts_toward_the_sample_but_adds_no_keywords() {
    let mut jds = vec![JD_BACKEND; 4];
    jds.push("%%% ---- ### 1234 ....");
    let report = skill_gaps(&jds, resume(RESUME));
    assert_eq!(report.sample, 5);
    assert_eq!(count_of(&report.gaps, "kubernetes"), Some(4));
}

#[test]
fn zero_overlap_still_lists_the_recurring_keywords() {
    let jds = vec![JD_BACKEND; 5];
    let gaps = gaps_of(&jds, "Pastry chef with ten years of croissant experience.");
    assert_eq!(count_of(&gaps, "kubernetes"), Some(5));
    assert_eq!(count_of(&gaps, "postgresql"), Some(5));
}

/// A 15-gap truncation of `keyword_coverage` (alphabetical) would cut every keyword after
/// the 15th; the aggregate must still see the late-alphabet ones.
#[test]
fn a_late_alphabet_keyword_survives_where_a_fifteen_gap_cut_would_drop_it() {
    let jd = "Experience with Ansible, Bazel, Cassandra, Docker, Elasticsearch, Flink, Grafana, \
        Hadoop, Istio, Jenkins, Kafka, Linkerd, Mongodb, Terraform, \
        Vagrant and Zookeeper is required.";
    let gaps = gaps_of(&[jd; 5], "Wrote COBOL for ten years.");
    // More than the 15 a `keyword_coverage` cut keeps, fewer than the list cap, so a missing
    // late keyword can only mean a truncation bug.
    assert!(gaps.len() > 15 && gaps.len() < MAX_SKILL_GAPS);
    assert_eq!(count_of(&gaps, "zookeeper"), Some(5));
    assert_eq!(count_of(&gaps, "vagrant"), Some(5));
}

#[test]
fn the_list_is_capped_and_over_long_keywords_are_dropped() {
    let letter = |n: usize| char::from(b'a' + u8::try_from(n).unwrap());
    let many = (0..MAX_SKILL_GAPS + 10)
        .map(|i| format!("modulex{}{}", letter(i / 26), letter(i % 26)))
        .collect::<Vec<_>>()
        .join(" ");
    let long = "q".repeat(MAX_GAP_KEYWORD_BYTES + 1);
    let jd = format!("{many} {long} kubernetes");
    let gaps = gaps_of(&[jd.as_str(); 5], "Wrote COBOL.");
    assert_eq!(gaps.len(), MAX_SKILL_GAPS);
    assert!(gaps
        .iter()
        .all(|g| g.keyword.len() <= MAX_GAP_KEYWORD_BYTES));
    assert!(gaps.iter().all(|g| !g.keyword.starts_with("qqqq")));
    let only_long = format!("{long} {long}");
    assert!(gaps_of(&[only_long.as_str(); 5], "Wrote COBOL.").is_empty());
}

#[test]
fn a_keyword_is_counted_once_per_ad_however_often_it_repeats() {
    let jd = "Kubernetes kubernetes KUBERNETES Kubernetes backend backend engineer";
    let gaps = gaps_of(&[jd; 5], "Backend engineer.");
    assert_eq!(count_of(&gaps, "kubernetes"), Some(5));
}

#[test]
fn a_german_ad_against_a_german_resume_is_stemmed_on_both_sides() {
    let jd = "Wir suchen einen Entwickler mit Erfahrung in Kubernetes, Terraform und Datenbanken. \
        Sie entwickeln Dienste und betreuen unsere Plattform gemeinsam mit dem Team.";
    let resume = Some(GapResume {
        text:
            "Entwickler mit Erfahrung in Datenbanken und Plattformen, Dienste entwickeln im Team.",
        locale: "de",
    });
    let gaps = skill_gaps(&[jd; 5], resume).gaps;
    assert_eq!(count_of(&gaps, "kubernetes"), Some(5));
    assert_eq!(count_of(&gaps, "terraform"), Some(5));
    // Stemmed on both sides: the résumé's "Datenbanken" covers the ad's.
    assert_eq!(count_of(&gaps, "datenbanken"), None);
}

#[test]
fn an_application_that_reached_screening_before_a_rejection_is_not_counted() {
    let apps = vec![
        app("cold", "rejected", Some(NOW - 5 * DAY), "cold ad"),
        app("screened", "rejected", Some(NOW - 5 * DAY), "screened ad"),
    ];
    let screened = [user_event("interviewing"), user_event("rejected")];
    let events = |id: &str| {
        Some(if id == "screened" {
            &screened[..]
        } else {
            &[][..]
        })
    };
    assert_eq!(eligible_descriptions(&apps, events, NOW), vec!["cold ad"]);
}

#[test]
fn only_the_most_recent_ads_are_compared() {
    let apps: Vec<Application> = (0..MAX_GAP_ADS as u64 + 3)
        .map(|i| {
            app(
                &i.to_string(),
                "rejected",
                Some(NOW - (i + 1) * DAY),
                &format!("ad {i}"),
            )
        })
        .collect();
    let ads = eligible_descriptions(&apps, |_| Some(&[][..]), NOW);
    assert_eq!(ads.len(), MAX_GAP_ADS);
    assert_eq!(ads[0], "ad 0");
    assert!(!ads.contains(&"ad 202"));
}

#[test]
fn a_german_ad_against_an_english_resume_is_compared_unstemmed() {
    let jd = "Wir suchen einen Entwickler mit Erfahrung in Kubernetes, Terraform und Datenbanken.";
    let gaps = gaps_of(&[jd; 5], "Backend engineer with PostgreSQL experience.");
    assert_eq!(count_of(&gaps, "kubernetes"), Some(5));
    assert_eq!(count_of(&gaps, "datenbanken"), Some(5));
}

#[test]
fn one_word_recurring_across_english_and_german_ads_is_one_summed_entry() {
    let german = "Wir suchen einen Entwickler mit Erfahrung in Kubernetes und Datenbanken.";
    let mut jds = vec![JD_BACKEND; 3];
    jds.extend([german; 3]);
    let gaps = gaps_of(&jds, "Backend engineer with PostgreSQL experience.");
    assert_eq!(gaps.iter().filter(|g| g.keyword == "kubernetes").count(), 1);
    assert_eq!(count_of(&gaps, "kubernetes"), Some(6));
    // Only the German ads carry it, and it is still a single entry.
    assert_eq!(count_of(&gaps, "datenbanken"), Some(3));
}

#[test]
fn word_forms_sharing_a_stem_in_one_ad_are_one_keyword_counted_once() {
    let jd = "We need a developer. Developers here ship services with Terraform every week.";
    let gaps = gaps_of(&[jd; 5], "Wrote COBOL.");
    // The display map keeps the smallest form of a stem, so the ad contributes one entry.
    assert_eq!(count_of(&gaps, "developer"), Some(5));
    assert_eq!(count_of(&gaps, "developers"), None);
}

#[test]
fn only_the_first_bytes_of_an_ad_contribute_keywords() {
    // Multi-byte filler so the cut must land on a char boundary, not just a byte index.
    let filler = "é".repeat(MAX_GAP_AD_BYTES);
    let jd = format!("Kubernetes {filler} Terraform");
    let apps: Vec<Application> = (0..5)
        .map(|i| app(&format!("a{i}"), "rejected", Some(NOW - 5 * DAY), &jd))
        .collect();
    let ads = eligible_descriptions(&apps, |_| Some(&[][..]), NOW);
    assert!(ads.iter().all(|ad| ad.len() <= MAX_GAP_AD_BYTES));
    let gaps = gaps_of(&ads, "Wrote COBOL.");
    assert_eq!(count_of(&gaps, "kubernetes"), Some(5));
    // Only after the cap, in every ad: must not be counted.
    assert_eq!(count_of(&gaps, "terraform"), None);
}

#[test]
fn a_cut_inside_a_word_drops_the_partial_word_but_a_boundary_cut_keeps_it() {
    let filler = "a ".repeat(MAX_GAP_AD_BYTES / 2 - 2);
    // The cap lands inside "Kubernetes" (4 bytes of it fit after the filler).
    let mid_word = format!("{filler}Kubernetes ops");
    let apps = vec![app("a", "rejected", Some(NOW - 5 * DAY), &mid_word)];
    let ad = eligible_descriptions(&apps, |_| Some(&[][..]), NOW)[0];
    assert!(ad.len() <= MAX_GAP_AD_BYTES);
    assert!(!ad.contains("Kube"), "partial word kept");
    // The cap lands exactly after a whole word: nothing is dropped.
    let whole = format!("{filler}Kube ops");
    let apps = vec![app("b", "rejected", Some(NOW - 5 * DAY), &whole)];
    let ad = eligible_descriptions(&apps, |_| Some(&[][..]), NOW)[0];
    assert!(ad.ends_with("Kube"));
}

#[test]
fn inflections_of_one_stem_are_one_keyword_with_their_ads_summed() {
    let mut jds = vec!["Hiring a developer to ship Terraform services."; 2];
    jds.extend(vec!["Hiring developers to ship Terraform services."; 3]);
    let gaps = gaps_of(&jds, "Wrote COBOL.");
    // 2 + 3 ads, labelled by the most frequent form; neither form is listed on its own.
    assert_eq!(count_of(&gaps, "developers"), Some(5));
    assert_eq!(count_of(&gaps, "developer"), None);
}
