//! `missingMetrics`: which experience bullets are flagged, the caps, and the
//! company/title read off the role header.

use super::{support::*, *};
use crate::validate::content::missing_metrics::{MAX_MISSING_PER_ROLE, MAX_MISSING_TOTAL};

fn flagged(generated: &str) -> Vec<MissingMetric> {
    report_against(generated, generated).missing_metrics
}

fn bullets(m: &[MissingMetric]) -> Vec<&str> {
    m.iter().map(|m| m.bullet.as_str()).collect()
}

#[test]
fn only_bullets_without_a_digit_or_percent_are_flagged() {
    let m = flagged(
        "Jane Doe\n\nEXPERIENCE\n\nSenior Backend Engineer | Acme Payments | 2021 - Present\n\
         - Cut latency from 480ms to 90ms\n\
         - Improved the retry scheduler\n\
         - Reduced failed settlements by a third\n\
         - Reached full uptime\n",
    );
    assert_eq!(
        bullets(&m),
        [
            "Improved the retry scheduler",
            "Reduced failed settlements by a third"
        ]
    );
}

#[test]
fn a_year_or_quarter_is_a_date_not_a_result_but_version_digits_count() {
    let m = flagged(
        "Jane\n\nEXPERIENCE\n\nEngineer | Acme | 2020 - 2022\n\
         - Led the migration in 2021\n- Shipped the Q3 roadmap\n\
         - Ported the service to Python 3\n- Moved storage to S3\n",
    );
    assert_eq!(
        bullets(&m),
        ["Led the migration in 2021", "Shipped the Q3 roadmap"]
    );
}

#[test]
fn a_year_in_date_context_is_stripped_but_a_count_that_looks_like_a_year_is_kept() {
    let m = flagged(
        "Jane\n\nEXPERIENCE\n\nEngineer | Acme | 2020 - 2022\n\
         - Served 2000 customers\n- Joined since 2019\n- Ran it from March 2018\n\
         - Owned it 2019 - Present\n- Wrote docs 2019\u{2013}2021\n",
    );
    assert_eq!(bullets(&m), ["Joined since 2019", "Ran it from March 2018"]);
    assert_eq!(MAX_MISSING_PER_ROLE, 2);
}

#[test]
fn a_stack_or_label_line_is_not_flagged() {
    let m = flagged(
        "Jane\n\nEXPERIENCE\n\nEngineer | Acme | 2020 - 2022\n\
         - Tech: Rust, Docker, Kubernetes\n- Languages: Python and Go\n\
         - Led the whole engineering team: coaching and hiring across the whole organisation\n",
    );
    assert_eq!(
        bullets(&m),
        ["Led the whole engineering team: coaching and hiring across the whole organisation"]
    );
}

#[test]
fn a_percent_sign_or_non_ascii_digit_counts_as_a_number() {
    let m = flagged(
        "Jane\n\nEXPERIENCE\n\nEngineer | Acme | 2020 - 2022\n\
         - Grew revenue by %\n- Served \u{0663}\u{0664} clients\n- Wrote docs\n",
    );
    assert_eq!(bullets(&m), ["Wrote docs"]);
}

#[test]
fn per_role_and_total_caps_hold_in_document_order() {
    assert_eq!(MAX_MISSING_PER_ROLE, 2);
    let role = |n: &str| {
        format!(
            "Engineer | Company{n} | 2010 - 2012\n- first{n} did a thing\n- second{n} did a thing\n- third{n} did a thing\n\n"
        )
    };
    let doc = format!(
        "Jane\n\nEXPERIENCE\n\n{}",
        ["a", "b", "c", "d"].map(role).concat()
    );
    let m = flagged(&doc);
    assert_eq!(m.len(), MAX_MISSING_TOTAL);
    assert_eq!(
        bullets(&m),
        [
            "firsta did a thing",
            "seconda did a thing",
            "firstb did a thing",
            "secondb did a thing",
            "firstc did a thing",
            "secondc did a thing"
        ]
    );
}

#[test]
fn a_cover_letter_is_empty_and_so_is_a_resume_with_no_bullets() {
    let doc = "Jane\n\nEXPERIENCE\n\nEngineer | Acme | 2020 - 2022\n- Wrote docs\n";
    assert!(letter_report_for(doc, doc, EN_JOB_AD)
        .missing_metrics
        .is_empty());
    assert!(flagged("Jane\n\nSUMMARY\n\nWrote docs for everyone.\n").is_empty());
}

#[test]
fn bullets_outside_experience_are_not_flagged() {
    let m = flagged(
        "Jane\n\nPROJECTS\n\n**Ledger** · Rust\n- Wrote the parser\n\nEXPERIENCE\n\nEngineer | Acme | 2020 - 2022\n- Wrote docs\n",
    );
    assert_eq!(bullets(&m), ["Wrote docs"]);
}

#[test]
fn company_title_and_role_line_come_from_the_role_header() {
    let m = flagged(
        "Jane\n\nEXPERIENCE\n\nSenior Backend Engineer | Acme Payments | 2021 - Present\n- Wrote docs\n",
    );
    let [only] = m.as_slice() else {
        panic!("{m:?}")
    };
    assert_eq!(only.company.as_deref(), Some("Acme Payments"));
    assert_eq!(only.title.as_deref(), Some("Senior Backend Engineer"));
    assert_eq!(
        only.role_line,
        "Senior Backend Engineer | Acme Payments | 2021 - Present"
    );
}

#[test]
fn an_unknown_title_or_company_is_null() {
    // A one-segment header names an employer but no title.
    let m = flagged("Jane\n\nEXPERIENCE\n\nAcme | 2020 - 2022\n- Wrote docs\n");
    let [only] = m.as_slice() else {
        panic!("{m:?}")
    };
    assert_eq!(only.company.as_deref(), Some("Acme"));
    assert_eq!(only.title, None);
    // A line the parser reads as no entry opens no role, so its bullets are not flagged.
    assert!(flagged("Jane\n\nEXPERIENCE\n\nJan 2020 - Present\n- Wrote docs\n").is_empty());
    // Both unknown serialize present-and-null, as `string | null` in TS.
    let value = serde_json::to_value(MissingMetric {
        company: None,
        title: None,
        role_line: "r".into(),
        bullet: "b".into(),
    })
    .unwrap();
    assert!(value["company"].is_null() && value["title"].is_null());
    assert_eq!(value["roleLine"], "r");
}

#[test]
fn a_german_resume_is_flagged_the_same_way() {
    let r = report_in("de", DE_CLEAN, DE_SOURCE, DE_JOB_AD);
    // Every DE_CLEAN bullet but the last ones carries a figure.
    assert_eq!(
        bullets(&r.missing_metrics),
        [
            "Die Flotte nach AWS gebracht und die Bereitstellung in Terraform festgehalten",
            "Zwei Werke bei ihren Abrechnungsdiensten begleitet"
        ]
    );
    assert_eq!(
        r.missing_metrics[0].company.as_deref(),
        Some("Globex Logistics")
    );
    assert_eq!(
        r.missing_metrics[1].company.as_deref(),
        Some("IBM Deutschland GmbH")
    );
    assert_eq!(r.missing_metrics[1].title.as_deref(), Some("IT-Beraterin"));
}
