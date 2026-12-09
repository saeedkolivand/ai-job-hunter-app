use super::*;
use Requirement::{NiceToHave as Nice, Required as Req};

type Row<'a> = (&'a str, Option<&'a str>, Requirement);

fn got(text: &str) -> Vec<(String, Option<String>, Requirement)> {
    detect("", text)
        .into_iter()
        .map(|r| (r.language, r.level, r.requirement))
        .collect()
}

fn want(items: &[Row]) -> Vec<(String, Option<String>, Requirement)> {
    items
        .iter()
        .map(|(l, lv, r)| (l.to_string(), lv.map(String::from), *r))
        .collect()
}

/// Sentences copied from real scraped postings (language lines only).
#[test]
fn real_german_and_dutch_specimens() {
    let cases: &[(&str, &[Row])] = &[
        ("Du verfügst über sehr gute Deutsch- und Englischkenntnisse in Wort und Schrift.", &[("de", None, Req), ("en", None, Req)]),
        (
            "Verhandlungssicheres Englisch für die Arbeit im Team; gute Deutschkenntnisse für die teamübergreifende Kommunikation und Koordination sind wünschenswert",
            &[("en", Some("business"), Req), ("de", None, Nice)],
        ),
        (
            "Verhandlungssichere Deutschkenntnisse sowie eine strukturierte, lösungsorientierte Arbeitsweise gepaart mit ausgeprägter Kommunikations- und Teamfähigkeit",
            &[("de", Some("business"), Req)],
        ),
        ("Im Technologiebereich der Deutschen Bank entwickeln interdisziplinäre, agile Teams skalierbare Lösungen.", &[]),
        ("Mit unseren rund 2.200 Mitarbeitenden verantworten wir den Vertrieb in ganz Deutschland.", &[]),
        ("Sprachkenntnisse: Englisch, Deutsch", &[]),
        ("Fluent English (German is a plus)", &[("en", Some("fluent"), Req), ("de", None, Nice)]),
        ("Goede beheersing van de Nederlandse en Engelse taal, zowel mondeling als schriftelijk.", &[("nl", None, Req), ("en", None, Req)]),
        (
            "Een HBO-diploma en affiniteit met .NET/C# en frontend (React) zijn vereist, evenals vloeiende Nederlandse taalvaardigheid.",
            &[("nl", Some("fluent"), Req)],
        ),
        ("Please apply only if you currently live in the Netherlands and speak Dutch fluently.", &[("nl", Some("fluent"), Req)]),
        ("Excellent written and spoken communication skills in both Dutch and English.", &[("nl", None, Req), ("en", None, Req)]),
        ("Jij zorgt voor de mobiliteit van Nederland", &[]),
        ("The role requires Dutch and English fluency, 8+ years of Java experience, and a strong AWS toolkit.", &[("nl", Some("fluent"), Req), ("en", Some("fluent"), Req)]),
        ("You'll work with clients across markets, mainly Dutch, with strong demand from Germany too.", &[]),
        ("Serving as the main point of contact for our German-speaking accounts, you will take on an essential role.", &[]),
    ];
    for (text, expected) in cases {
        assert_eq!(got(text), want(expected), "{text}");
    }
}

#[test]
fn phrasing_table() {
    let cases: &[(&str, &[Row])] = &[
        // English: required
        (
            "Fluent in German (C1) is required",
            &[("de", Some("C1"), Req)],
        ),
        ("business-fluent German", &[("de", Some("business"), Req)]),
        ("German native speaker", &[("de", Some("native"), Req)]),
        ("Dutch is a must", &[("nl", None, Req)]),
        ("Spanish B2 or higher", &[("es", Some("B2"), Req)]),
        (
            "English (C2), German (B2)",
            &[("en", Some("C2"), Req), ("de", Some("B2"), Req)],
        ),
        (
            "Fluent in German, English and French",
            &[
                ("de", Some("fluent"), Req),
                ("en", Some("fluent"), Req),
                ("fr", Some("fluent"), Req),
            ],
        ),
        // English: nice to have
        ("German is a plus", &[("de", None, Nice)]),
        ("Dutch is nice to have", &[("nl", None, Nice)]),
        (
            "Fluent French would be an advantage",
            &[("fr", Some("fluent"), Nice)],
        ),
        (
            "Fluent English required, German is a plus",
            &[("en", Some("fluent"), Req), ("de", None, Nice)],
        ),
        // German
        (
            "Fließende Deutschkenntnisse",
            &[("de", Some("fluent"), Req)],
        ),
        (
            "Verhandlungssicheres Deutsch",
            &[("de", Some("business"), Req)],
        ),
        (
            "Deutsch auf muttersprachlichem Niveau",
            &[("de", Some("native"), Req)],
        ),
        ("Deutschkenntnisse erforderlich", &[("de", None, Req)]),
        (
            "Wir setzen sehr gute Deutschkenntnisse voraus",
            &[("de", None, Req)],
        ),
        (
            "Verhandlungssichere Englischkenntnisse sind von Vorteil",
            &[("en", Some("business"), Nice)],
        ),
        (
            "Gute Französischkenntnisse sind wünschenswert",
            &[("fr", None, Nice)],
        ),
        (
            "Idealerweise sprichst du auch Niederländisch",
            &[("nl", None, Nice)],
        ),
        (
            "Fließend Deutsch, Englisch von Vorteil",
            &[("de", Some("fluent"), Req), ("en", None, Nice)],
        ),
        (
            "Kenntnisse der deutschen Sprache sind Voraussetzung",
            &[("de", None, Req)],
        ),
        // Dutch
        ("Vloeiend Nederlands", &[("nl", Some("fluent"), Req)]),
        (
            "Goede beheersing van de Nederlandse taal",
            &[("nl", None, Req)],
        ),
        ("Kennis van het Frans is een pré", &[("fr", None, Nice)]),
        ("Duits is een plus", &[("de", None, Nice)]),
        // French / Spanish
        ("Anglais courant exigé", &[("en", Some("fluent"), Req)]),
        (
            "Español nativo imprescindible",
            &[("es", Some("native"), Req)],
        ),
    ];
    for (text, expected) in cases {
        assert_eq!(got(text), want(expected), "{text}");
    }
}

#[test]
fn negation_and_false_friends_emit_nothing() {
    for text in [
        "German is not required",
        "No German needed",
        "Kein Deutsch erforderlich",
        "Geen Nederlands vereist",
        "German isn't necessary for this role",
        "our German office is in Berlin",
        "Join GermanTechJobs and find your next role",
        "English is our working language",
        "Arbeitssprache ist Englisch",
        "Experience with the German market is required",
        "Knowledge of German tax law is required",
        "Fluent in German or English",
        "Deutsch/Englisch fließend",
        "German-speaking customers",
        "We are a German company, fluent in innovation",
        "Deutsche Bank",
        "Our customers are French, Spanish and German",
        "",
    ] {
        assert!(
            got(text).is_empty(),
            "should emit nothing: {text:?} -> {:?}",
            got(text)
        );
    }
}

#[test]
fn marker_binds_to_its_own_bullet() {
    let text = "Requirements\n• Fließend Deutsch\n• Englisch von Vorteil\n• 3 Jahre Erfahrung";
    assert_eq!(
        got(text),
        want(&[("de", Some("fluent"), Req), ("en", None, Nice)])
    );
}

#[test]
fn required_beats_nice_across_sentences() {
    let text = "German is a plus. Fluent German (C1) is required.";
    assert_eq!(got(text), want(&[("de", Some("C1"), Req)]));
}

#[test]
fn title_is_scanned() {
    let found = detect("Sales Manager (German native)", "");
    assert_eq!(found.len(), 1);
    assert_eq!(found[0].language, "de");
}

#[test]
fn only_required_unspoken_languages_flag() {
    let langs = JobLanguages::detected(
        "",
        "Fluent German required. Dutch is a plus. Fluent English.",
    );
    let speaks = |l: &[&str]| l.iter().map(|s| s.to_string()).collect::<Vec<_>>();
    assert_eq!(langs.unspoken_required(&speaks(&["en"])), vec!["de"]);
    assert!(langs.unspoken_required(&speaks(&["en", "DE"])).is_empty());
    // Empty preference = filter off.
    assert!(langs.unspoken_required(&[]).is_empty());
}

#[test]
fn ai_answer_replaces_detector_and_is_sanitised() {
    let ai = JobLanguages::from_ai(vec![
        LanguageRequirement {
            language: " DE ".into(),
            level: Some("".into()),
            requirement: Requirement::NiceToHave,
        },
        LanguageRequirement {
            language: "german".into(),
            level: None,
            requirement: Requirement::Required,
        },
        LanguageRequirement {
            language: "de".into(),
            level: Some("C1".into()),
            requirement: Requirement::Required,
        },
    ]);
    assert_eq!(ai.source, LanguageSource::Ai);
    assert_eq!(ai.items.len(), 1);
    assert_eq!(ai.items[0].requirement, Requirement::Required);
    assert_eq!(
        normalize_spoken(vec!["EN".into(), "en".into(), "xyz".into(), " nl".into()]),
        vec!["en", "nl"]
    );
}

#[test]
fn wire_shape_is_stable() {
    let json = serde_json::to_value(LanguageRequirement {
        language: "de".into(),
        level: None,
        requirement: Requirement::NiceToHave,
    })
    .unwrap();
    assert_eq!(
        json,
        serde_json::json!({ "language": "de", "requirement": "nice_to_have" })
    );
}

mod posting_items {
    use super::*;
    use serde_json::json;

    #[test]
    fn annotate_flags_by_stored_result_and_falls_back_to_the_text() {
        let stored =
            serde_json::to_value(JobLanguages::detected("", "Fluent German required.")).unwrap();
        let mut items = vec![
            json!({ "title": "A", "description": "x", "languages": stored }),
            json!({ "title": "B", "description": "Verhandlungssicheres Niederländisch ist Voraussetzung." }),
            json!({ "title": "C", "description": "German is a plus." }),
        ];
        postings::annotate(&mut items, &["en".to_string()]);
        assert_eq!(items[0]["requiresLanguages"], json!(["de"]));
        assert_eq!(items[1]["requiresLanguages"], json!(["nl"]));
        assert!(items[2].get("requiresLanguages").is_none());

        let mut off = vec![json!({ "title": "A", "description": "Fluent German required." })];
        postings::annotate(&mut off, &[]);
        assert!(off[0].get("requiresLanguages").is_none());
    }

    #[test]
    fn a_description_update_redetects_unless_the_ai_answered() {
        let mut item = json!({ "title": "A" });
        let obj = item.as_object_mut().unwrap();
        postings::refresh_item(obj, "Fluent German required.");
        let first: JobLanguages = serde_json::from_value(obj["languages"].clone()).unwrap();
        assert_eq!(first.source, LanguageSource::Detector);
        assert_eq!(first.items.len(), 1);

        postings::set_item(obj, &JobLanguages::from_ai(vec![]));
        postings::refresh_item(obj, "Fluent German required.");
        let kept: JobLanguages = serde_json::from_value(obj["languages"].clone()).unwrap();
        assert_eq!(kept.source, LanguageSource::Ai);
        assert!(kept.items.is_empty());
    }
}
