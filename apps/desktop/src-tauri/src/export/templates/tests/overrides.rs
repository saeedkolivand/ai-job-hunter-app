//! Per-export font-family + body-size overrides (`with_font_override`,
//! `with_size_override`, `for_request*`).

use crate::export::templates::Template;
use crate::export::types::{
    DocumentType, ExportFormat, ExportRequest, FontFamily, LetterLayout, TemplateId,
};

fn base() -> Template {
    Template::get(TemplateId::Classic)
}

#[test]
fn size_override_clamps_to_nine_through_twelve() {
    assert_eq!(base().with_size_override(Some(8.0)).body_pt, 9.0);
    assert_eq!(base().with_size_override(Some(13.0)).body_pt, 12.0);
    assert_eq!(base().with_size_override(Some(11.0)).body_pt, 11.0);
}

#[test]
fn size_override_ignores_non_finite_and_absent() {
    let t = base();
    for bad in [
        None,
        Some(f32::NAN),
        Some(f32::INFINITY),
        Some(f32::NEG_INFINITY),
    ] {
        let o = base().with_size_override(bad);
        assert_eq!(
            (o.name_pt, o.section_pt, o.body_pt),
            (t.name_pt, t.section_pt, t.body_pt)
        );
    }
}

#[test]
fn size_override_scales_name_and_section_by_the_body_ratio() {
    let t = base();
    let o = base().with_size_override(Some(12.0));
    let ratio = 12.0 / t.body_pt;
    assert!((o.name_pt - t.name_pt * ratio).abs() < 1e-4);
    assert!((o.section_pt - t.section_pt * ratio).abs() < 1e-4);
    // Clamped input scales by the CLAMPED body, not the raw request.
    let c = base().with_size_override(Some(99.0));
    assert!((c.name_pt - o.name_pt).abs() < 1e-4);
}

#[test]
fn font_override_sets_every_role_and_none_is_a_noop() {
    let o = base().with_font_override(Some(FontFamily::SourceSerif4));
    assert_eq!(o.fonts.name_family, FontFamily::SourceSerif4);
    assert_eq!(o.fonts.heading_family, FontFamily::SourceSerif4);
    assert_eq!(o.fonts.body_family, FontFamily::SourceSerif4);
    assert_eq!(
        format!("{:?}", base().with_font_override(None)),
        format!("{:?}", base())
    );
}

#[test]
fn absent_knobs_leave_every_template_byte_identical() {
    let request = ExportRequest {
        text: String::new(),
        format: ExportFormat::Pdf,
        document_type: DocumentType::Resume,
        template_id: TemplateId::Lebenslauf,
        meta: None,
        ats_mode: false,
        locale: None,
        contact: None,
        accent: None,
        font_family: None,
        body_pt: None,
        letter_layout: LetterLayout::Classic,
    };
    let plain = format!("{:?}", Template::get(TemplateId::Lebenslauf));
    assert_eq!(format!("{:?}", Template::for_request(&request)), plain);
    assert_eq!(
        format!("{:?}", Template::for_request_layout(&request)),
        plain
    );
}

#[test]
fn wire_ids_round_trip_for_font_family() {
    let f: FontFamily = serde_json::from_str("\"source-serif-4\"").unwrap();
    assert_eq!(f, FontFamily::SourceSerif4);
    assert_eq!(
        serde_json::to_string(&FontFamily::Manrope).unwrap(),
        "\"manrope\""
    );
    assert!(serde_json::from_str::<FontFamily>("\"comic-sans\"").is_err());
}
