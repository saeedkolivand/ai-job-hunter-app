//! #1658 guard: no résumé template may leak a horizontal rule into the extracted
//! TEXT (box-drawing / underscore / dash runs), the shape that trips ATS parsers.
//! Section rules are Typst vector `line()`s (no text) and the résumé DOCX draws
//! none; this pins that. Extraction mirrors the validator: `pdf_extract` for PDF,
//! tag-stripped `word/document.xml` for DOCX.

use super::support::{build, part, text_of, RESUME};

/// `text_of` per paragraph: a `</w:p>` becomes a line break, so a separator-only
/// paragraph is its own line and is not glued to the prose around it.
fn paragraph_text(xml: &str) -> String {
    text_of(&xml.replace("</w:p>", "</w:p>\n"))
}
use crate::export::templates::{Template, CANONICAL_TEMPLATE_IDS};
use crate::export::typst_engine::{render_pdf, RenderOpts, TypstTemplate};
use crate::model::adapter::model_from_resume_text;

const SEPARATORS: &str = "_-—–=─━═·";

/// Rule-like artefacts in `text`: any box-drawing char, a contiguous run of 3+
/// of `_ - — – = ─ ━ ═`, or a line made only of separators (3+ of them, so
/// `·`-joined `· · ·` is caught but "A · B" and "2020 – 2023" are not).
fn rule_artefacts(text: &str) -> Vec<String> {
    let mut found = Vec::new();
    for line in text.lines() {
        let t = line.trim();
        let seps = t.chars().filter(|c| SEPARATORS.contains(*c)).count();
        let only_seps = !t.is_empty() && t.chars().all(|c| SEPARATORS.contains(c) || c == ' ');
        let run = t
            .chars()
            .fold((0usize, 0usize), |(cur, max), c| {
                let n = if "_-—–=─━═".contains(c) {
                    cur + 1
                } else {
                    0
                };
                (n, max.max(n))
            })
            .1;
        let boxed = t.chars().any(|c| ('\u{2500}'..='\u{257F}').contains(&c));
        if boxed || run >= 3 || (only_seps && seps >= 3) {
            found.push(t.to_string());
        }
    }
    found
}

#[test]
fn detector_flags_rules_but_not_legit_content() {
    for bad in [
        "────────",
        "_____",
        "- - -",
        "· · ·",
        "====",
        "a ━ b",
        "x --- y",
    ] {
        assert!(!rule_artefacts(bad).is_empty(), "{bad:?} must be flagged");
    }
    for ok in [
        "Acme  2020 – 2023",
        "Rust · SQLite · Clap",
        "Jan 2020 - Present",
        "• led a team",
        "jane-doe@x.io",
    ] {
        assert!(rule_artefacts(ok).is_empty(), "{ok:?} must pass");
    }
}

#[test]
fn no_template_emits_a_text_rule_in_pdf_or_docx() {
    let model = model_from_resume_text(RESUME);
    for id in CANONICAL_TEMPLATE_IDS {
        let template = Template::get(id);
        let pdf = render_pdf(
            &model,
            TypstTemplate::from_template(&template),
            &RenderOpts::default(),
            Some(&template),
        )
        .unwrap_or_else(|e| panic!("render_pdf({id:?}): {e:?}"));
        let pdf_text = pdf_extract::extract_text_from_mem(&pdf)
            .unwrap_or_else(|e| panic!("{id:?}: pdf extract: {e:?}"));
        let hits = rule_artefacts(&pdf_text);
        assert!(hits.is_empty(), "{id:?} PDF text has rule lines: {hits:?}");

        for ats in [false, true] {
            let docx_text = paragraph_text(&part(&build(id, ats), "word/document.xml"));
            let hits = rule_artefacts(&docx_text);
            assert!(
                hits.is_empty(),
                "{id:?} DOCX (ats={ats}) text has rule lines: {hits:?}"
            );
        }
    }
}

#[test]
fn a_rule_paragraph_between_prose_is_caught_in_docx_text() {
    let xml = "<w:p><w:r><w:t>Jane</w:t></w:r></w:p><w:p><w:r><w:t>- - -</w:t></w:r></w:p><w:p><w:r><w:t>Engineer</w:t></w:r></w:p>";
    assert!(!rule_artefacts(&paragraph_text(xml)).is_empty());
    assert!(
        rule_artefacts(&text_of(xml)).is_empty(),
        "the old joined text hid it"
    );
}
