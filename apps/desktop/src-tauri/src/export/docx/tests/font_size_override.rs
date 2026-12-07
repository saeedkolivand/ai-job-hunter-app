//! Per-export size / font overrides reach the DOCX résumé and letter paths.

use super::support::{document_xml, letter_request, resume_request};
use crate::export::docx::generate_docx;
use crate::export::types::{FontFamily, LetterLayout, TemplateId};

#[test]
fn body_size_override_reaches_resume_and_letter_docx() {
    // Classic body_pt 10.5 -> 12 (24 half-points); unset stays 21.
    let mut r = resume_request(TemplateId::Classic);
    let none = document_xml(&generate_docx(&r).expect("docx"));
    assert!(none.contains(r#"w:sz w:val="21""#) && !none.contains(r#"w:sz w:val="24""#));
    r.body_pt = Some(13.0); // clamps to 12
    assert!(document_xml(&generate_docx(&r).expect("docx")).contains(r#"w:sz w:val="24""#));

    let mut l = letter_request(
        "Jane Doe\n\nDear Hiring Manager,\n\nHello.\n\nSincerely,\nJane Doe",
        LetterLayout::Classic,
    );
    l.body_pt = Some(12.0);
    assert!(document_xml(&generate_docx(&l).expect("docx")).contains(r#"w:sz w:val="24""#));
}

#[test]
fn font_override_uses_the_docx_fallback_mapping() {
    let mut r = resume_request(TemplateId::Classic);
    r.font_family = Some(FontFamily::SourceSerif4);
    let xml = document_xml(&generate_docx(&r).expect("docx"));
    assert!(
        xml.contains("Georgia"),
        "SourceSerif4 falls back to Georgia in DOCX: {xml}"
    );
}
