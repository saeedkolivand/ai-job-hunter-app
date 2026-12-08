use super::render_project;
use crate::pipeline::resume::project_seed::ProjectOut;
use crate::validate::content::lexicon::{
    PROJECT_DESCRIPTION_MAX_CJK_CHARS, PROJECT_DESCRIPTION_MAX_WORDS,
};

fn project(description: &str) -> ProjectOut {
    ProjectOut {
        name: "Atlas".to_string(),
        links: vec!["https://github.com/x/atlas".to_string()],
        stack: vec!["Rust".to_string(), "Tauri".to_string()],
        description: description.to_string(),
    }
}

fn last_line(out: &str) -> &str {
    out.lines().last().unwrap()
}

#[test]
fn a_multi_sentence_description_renders_as_its_first_sentence() {
    let out = render_project(&project("Built a job tracker. It also syncs. And exports."));
    assert_eq!(last_line(&out), "Built a job tracker.");
    assert!(out.starts_with("**Atlas** · https://github.com/x/atlas\nRust · Tauri\n"));
}

#[test]
fn an_over_cap_sentence_is_cut_at_a_word_boundary_with_an_ellipsis() {
    let long = (1..=40)
        .map(|i| format!("w{i}"))
        .collect::<Vec<_>>()
        .join(" ");
    let line = last_line(&render_project(&project(&long))).to_string();
    assert!(line.ends_with("w20…"), "{line}");
    assert_eq!(
        line.split_whitespace().count(),
        PROJECT_DESCRIPTION_MAX_WORDS
    );
}

#[test]
fn a_short_description_is_unchanged() {
    let out = render_project(&project("Tracks applications locally."));
    assert_eq!(last_line(&out), "Tracks applications locally.");
}

#[test]
fn a_link_is_never_split_by_the_cut() {
    let filler = (1..=18)
        .map(|i| format!("w{i}"))
        .collect::<Vec<_>>()
        .join(" ");
    let text =
        format!("{filler} [the live demo site](https://example.com/a.b) and more words here");
    let line = last_line(&render_project(&project(&text))).to_string();
    assert!(
        !line.contains('[') || line.contains("](https://example.com/a.b)"),
        "{line}"
    );
    let url = format!("{filler} w19 https://example.com/very/long/path.html tail words");
    assert!(last_line(&render_project(&project(&url))).contains("w19"));
    let sentence = "See https://example.com/a.b for details. More.";
    assert_eq!(
        last_line(&render_project(&project(sentence))),
        "See https://example.com/a.b for details."
    );
}

#[test]
fn the_tier_rules_for_an_empty_stack_or_description_are_unchanged() {
    let mut bare = project("");
    bare.stack.clear();
    assert_eq!(
        render_project(&bare),
        "• Atlas · https://github.com/x/atlas"
    );
    assert_eq!(render_project(&project("")).lines().count(), 2);
}

#[test]
fn an_abbreviation_does_not_end_the_sentence() {
    for (text, want) in [
        (
            "Built a CLI, e.g. a parser for logs. Then more.",
            "Built a CLI, e.g. a parser for logs.",
        ),
        (
            "Search engine for Acme Inc. powering the shop. More.",
            "Search engine for Acme Inc. powering the shop.",
        ),
        (
            "Served the U.S. market with a team. Next.",
            "Served the U.S. market with a team.",
        ),
        ("Faster vs. the old one. Next.", "Faster vs. the old one."),
        (
            "Parsers, linters, etc. for many tools. Next.",
            "Parsers, linters, etc. for many tools.",
        ),
    ] {
        assert_eq!(last_line(&render_project(&project(text))), want);
    }
}

#[test]
fn a_stray_parenthesis_does_not_collapse_the_cut() {
    let steps = format!(
        "Steps: 1) ingest logs 2) parse them {}",
        (1..=30)
            .map(|i| format!("w{i}"))
            .collect::<Vec<_>>()
            .join(" ")
    );
    let line = last_line(&render_project(&project(&steps))).to_string();
    assert_eq!(
        line.split_whitespace().count(),
        PROJECT_DESCRIPTION_MAX_WORDS
    );
}

#[test]
fn cjk_text_ends_at_a_fullwidth_stop_and_is_capped_by_characters() {
    let out = render_project(&project("ログを解析するツールを作った。次の文です。"));
    assert_eq!(last_line(&out), "ログを解析するツールを作った。");
    let kanji = "漢".repeat(100);
    let line = last_line(&render_project(&project(&kanji))).to_string();
    assert_eq!(line.chars().count(), PROJECT_DESCRIPTION_MAX_CJK_CHARS + 1);
    assert!(line.ends_with('…'));
}

#[test]
fn dotted_words_are_not_abbreviations_and_a_cjk_cut_drops_a_whole_link() {
    for (text, want) in [
        ("Built with .NET. Added exports.", "Built with .NET."),
        ("Runs on Node.js. Added exports.", "Runs on Node.js."),
    ] {
        assert_eq!(last_line(&render_project(&project(text))), want);
    }
    let text = format!(
        "{}[ドキュメント](https://example.com/docs)です",
        "あ".repeat(36)
    );
    let line = last_line(&render_project(&project(&text))).to_string();
    assert!(!line.contains('[') && line.ends_with('…'), "{line}");
}
