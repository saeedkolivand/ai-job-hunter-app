use super::*;
use Requirement::{NiceToHave as Nice, Required as Req};

/// Review round 1 (#1682): every sentence below once came out wrongly flagged.
#[test]
fn precision_regressions_emit_nothing_or_nice_only() {
    for text in [
        "Must have 5 years of experience in the German automotive industry",
        "Must collaborate with our German colleagues",
        "We are looking for someone to join our German team",
        "German payroll experience required",
        "German work permit is required",
        "We need someone to work with our German team",
        "Strong analytical skills and German accounting experience",
        "React Native engineer working in a German scale-up",
        "Fluent in German, French or English",
        "Fluent in German, French and/or English",
        "Neither German nor Dutch is required",
        "German skills are non-mandatory",
        "C1 level in German",
    ] {
        assert!(
            got(text).is_empty(),
            "should emit nothing: {text:?} -> {:?}",
            got(text)
        );
    }
}

#[test]
fn a_nice_section_heading_downgrades_the_lines_under_it() {
    for text in [
        "Nice to have:\n• Fluent German",
        "Preferred qualifications:\n- German (C1)",
        "Bonus points\nFließend Deutsch",
        "Wünschenswert:\n• Verhandlungssicheres Deutsch\n• Niederländisch",
        "Pluspunten:\n• Vloeiend Nederlands",
    ] {
        assert!(
            got(text).iter().all(|r| r.2 == Nice),
            "{text:?} -> {:?}",
            got(text)
        );
        assert!(!got(text).is_empty(), "still recorded as nice: {text:?}");
    }
    // A later required heading ends the nice section.
    assert_eq!(
        got("Nice to have:\n• Dutch\nRequirements:\n• Fluent German"),
        want(&[("nl", None, Nice), ("de", Some("fluent"), Req)])
    );
}

#[test]
fn only_a_native_speaker_is_native() {
    assert_eq!(
        got("German native speaker"),
        want(&[("de", Some("native"), Req)])
    );
    assert_eq!(
        got("Native-level German required"),
        want(&[("de", Some("native"), Req)])
    );
    assert_eq!(
        got("Deutsch als Muttersprache erforderlich"),
        want(&[("de", Some("native"), Req)])
    );
}

/// Review round (#1686 #8): promoting nice -> required drops the optional mention's level.
#[test]
fn promotion_does_not_keep_the_optional_level() {
    assert_eq!(
        got("German B2 is a plus. German required."),
        want(&[("de", None, Req)])
    );
}

/// Review round (#1686 #9): prose with a nice-to-have word is no heading, and a
/// plain `Requirements` line ends an optional section.
#[test]
fn only_real_headings_open_or_close_an_optional_section() {
    assert_eq!(
        got("We offer great benefits\nRequirements\nFluent German required"),
        want(&[("de", Some("fluent"), Req)])
    );
    // No heading follows to reset it: the prose line alone must not open a section.
    assert_eq!(
        got("We offer great benefits\nFluent German"),
        want(&[("de", Some("fluent"), Req)])
    );
    assert_eq!(
        got("Nice to have\nDutch\nRequirements\nFluent German"),
        want(&[("nl", None, Nice), ("de", Some("fluent"), Req)])
    );
}

/// Review round (#1686 #10): each name in an `and`-joined list keeps its own level.
#[test]
fn each_language_keeps_its_own_level() {
    assert_eq!(
        got("English C1 and German B2 required"),
        want(&[("en", Some("C1"), Req), ("de", Some("B2"), Req)])
    );
}
