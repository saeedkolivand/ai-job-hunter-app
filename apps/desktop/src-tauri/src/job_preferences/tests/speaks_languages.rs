use super::{support::*, *};

#[test]
fn spoken_languages_are_normalised_and_round_trip() {
    let (_dir, store) = open_store();
    store
        .set(&JobPreferences {
            speaks_languages: Some(vec![
                "EN".into(),
                "en".into(),
                " De ".into(),
                "english".into(),
            ]),
            ..blank()
        })
        .unwrap();
    assert_eq!(store.speaks_languages(), vec!["en", "de"]);
    assert_eq!(
        serde_json::to_value(store.get()).unwrap()["speaksLanguages"],
        serde_json::json!(["en", "de"])
    );
}

#[test]
fn an_empty_list_stores_as_filter_off_and_clear_resets_it() {
    let (_dir, store) = open_store();
    store
        .set(&JobPreferences {
            speaks_languages: Some(vec!["en".into()]),
            ..blank()
        })
        .unwrap();
    store
        .set(&JobPreferences {
            speaks_languages: Some(vec![]),
            ..blank()
        })
        .unwrap();
    assert!(store.speaks_languages().is_empty());

    store
        .set(&JobPreferences {
            speaks_languages: Some(vec!["nl".into()]),
            ..blank()
        })
        .unwrap();
    store.clear().unwrap();
    assert!(store.speaks_languages().is_empty());
}

#[test]
fn a_partial_update_keeps_the_spoken_languages() {
    let (_dir, store) = open_store();
    store
        .set(&JobPreferences {
            speaks_languages: Some(vec!["en".into()]),
            ..blank()
        })
        .unwrap();
    store
        .update(|stored| {
            Ok(JobPreferences {
                location: Some("Lisbon".into()),
                ..stored.clone()
            })
        })
        .unwrap();
    assert_eq!(store.speaks_languages(), vec!["en"]);
}
