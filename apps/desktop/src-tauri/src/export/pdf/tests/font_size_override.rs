//! Font/size overrides reach the résumé PDF/preview path (accent rides RenderOpts,
//! these ride the Template) and the letter.

use crate::export::pdf::generate_preview_svg;
use crate::export::types::{
    DocumentType, ExportFormat, ExportRequest, FontFamily, LetterLayout, TemplateId,
};

fn request(font: Option<FontFamily>, body_pt: Option<f32>) -> ExportRequest {
    ExportRequest {
        text: "Jane Doe\njane@example.com\n\nSKILLS\n- Rust, TypeScript, React, PostgreSQL\n"
            .to_string(),
        format: ExportFormat::Pdf,
        document_type: DocumentType::Resume,
        template_id: TemplateId::Classic,
        meta: None,
        ats_mode: false,
        locale: None,
        contact: None,
        accent: None,
        font_family: font,
        body_pt,
        letter_layout: LetterLayout::Classic,
    }
}

fn svg(r: &ExportRequest) -> String {
    generate_preview_svg(r).expect("preview").join("\n")
}

#[test]
fn absent_knobs_render_identically_and_overrides_change_the_pdf_path() {
    let plain = svg(&request(None, None));
    assert_eq!(
        plain,
        svg(&request(None, None)),
        "preview must be deterministic"
    );
    assert_ne!(
        plain,
        svg(&request(None, Some(12.0))),
        "body size must reach the résumé"
    );
    assert_ne!(
        plain,
        svg(&request(Some(FontFamily::SourceSerif4), None)),
        "font must reach the résumé"
    );
}

#[test]
fn letter_inherits_font_and_size() {
    let mut plain = request(None, None);
    plain.document_type = DocumentType::CoverLetter;
    plain.text = "Jane Doe\njane@example.com\n\nDear Hiring Manager,\n\nI am writing to apply.\n\nSincerely,\nJane Doe".to_string();
    let mut sized = plain.clone();
    sized.body_pt = Some(12.0);
    let mut faced = plain.clone();
    faced.font_family = Some(FontFamily::SourceSerif4);
    let base = svg(&plain);
    assert_ne!(base, svg(&sized));
    assert_ne!(base, svg(&faced));
}
