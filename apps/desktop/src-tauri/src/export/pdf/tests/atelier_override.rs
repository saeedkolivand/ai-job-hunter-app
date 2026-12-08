//! Atelier's `.typ` used to hardcode its fonts and 10.5pt body, so the font/size
//! controls were silently ignored in PDF + preview (DOCX applied them).

use crate::export::pdf::generate_preview_svg;
use crate::export::types::{
    DocumentType, ExportFormat, ExportRequest, FontFamily, LetterLayout, TemplateId,
};

fn svg(ats_mode: bool, font: Option<FontFamily>, body_pt: Option<f32>) -> String {
    let r = ExportRequest {
        text: "Jane Doe\nSenior Engineer\njane@example.com\n\nSUMMARY\nBuilds reliable systems.\n\nSKILLS\nRust, TypeScript\n".to_string(),
        format: ExportFormat::Pdf,
        document_type: DocumentType::Resume,
        template_id: TemplateId::Atelier,
        meta: None,
        ats_mode,
        locale: None,
        contact: None,
        accent: None,
        font_family: font,
        body_pt,
        letter_layout: LetterLayout::Classic,
    };
    generate_preview_svg(&r).expect("preview").join("\n")
}

#[test]
fn font_and_size_overrides_change_atelier_in_both_branches() {
    for ats in [true, false] {
        let base = svg(ats, None, None);
        assert_eq!(
            base,
            svg(ats, None, Some(10.5)),
            "10.5pt is the design default (ats={ats})"
        );
        assert_ne!(base, svg(ats, None, Some(12.0)), "size ignored (ats={ats})");
        assert_ne!(
            base,
            svg(ats, Some(FontFamily::Manrope), None),
            "font ignored (ats={ats})"
        );
    }
}
