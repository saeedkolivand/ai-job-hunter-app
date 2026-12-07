use super::super::types::{DocumentType, ExportFormat, GenerationMeta, LetterLayout, TemplateId};
use super::*;

mod ats_view;
mod filename;

// ── Fixtures (mirrors typst_engine/tests/letter_fixtures.rs — minimal but complete) ────────────

/// Short résumé fixture — exercises header + experience + skills blocks.
const FIXTURE_RESUME: &str = "\
Jane Doe
jane@example.com | https://linkedin.com/in/janedoe

EXPERIENCE
Senior Engineer | Acme Corp | 2021 – Present
- Designed distributed task scheduler reducing latency by 40 percent

SKILLS
Rust, TypeScript, PostgreSQL
";

/// US English cover-letter fixture — exercises letterhead + body + sign-off.
const LETTER_FIXTURE_US: &str = "\
Jane Smith
jane@example.com | https://linkedin.com/in/janesmith

June 2, 2025

Hiring Manager
Acme Corp

Dear Hiring Manager,

I am writing to express my strong interest in the Software Engineer position \
at Acme Corp.

Sincerely,

Jane Smith
";

/// The common shape every test below starts from — a minimal résumé/PDF
/// request. Each test spreads this and overrides only the fields its
/// scenario cares about, so a reviewer can see exactly what varies.
fn default_request() -> ExportRequest {
    ExportRequest {
        text: "Test".to_string(),
        format: ExportFormat::Pdf,
        document_type: DocumentType::Resume,
        template_id: TemplateId::Classic,
        meta: None,
        ats_mode: false,
        locale: None,
        contact: None,
        accent: None,
        font_family: None,
        body_pt: None,
        letter_layout: LetterLayout::Classic,
    }
}

// ── documents_render_preview_images ──────────────────────────────────────────

/// Résumé request → at least one page, every page is an SVG document,
/// mime_type is "image/svg+xml".
#[tokio::test]
async fn preview_resume_returns_svg_pages() {
    let request = ExportRequest {
        text: FIXTURE_RESUME.to_string(),
        ..default_request()
    };
    let result = documents_render_preview_images(request)
        .await
        .expect("preview_resume should succeed");

    assert!(
        !result.pages.is_empty(),
        "résumé preview must produce at least one page"
    );
    for (i, page) in result.pages.iter().enumerate() {
        assert!(
            page.contains("<svg"),
            "résumé preview page {i} must contain <svg; got start: {:?}",
            &page[..page.len().min(80)]
        );
    }
    assert_eq!(
        result.mime_type, "image/svg+xml",
        "mime_type must be image/svg+xml"
    );
}

/// Cover-letter request → at least one SVG page.
#[tokio::test]
async fn preview_cover_letter_returns_svg_pages() {
    let request = ExportRequest {
        text: LETTER_FIXTURE_US.to_string(),
        document_type: DocumentType::CoverLetter,
        template_id: TemplateId::SwissMinimal,
        locale: Some("us".to_string()),
        ..default_request()
    };
    let result = documents_render_preview_images(request)
        .await
        .expect("preview_cover_letter should succeed");

    assert!(
        !result.pages.is_empty(),
        "cover-letter preview must produce at least one page"
    );
    for (i, page) in result.pages.iter().enumerate() {
        assert!(
            page.contains("<svg"),
            "cover-letter preview page {i} must contain <svg; got start: {:?}",
            &page[..page.len().min(80)]
        );
    }
    assert_eq!(result.mime_type, "image/svg+xml");
}

/// Empty AND whitespace-only text are both rejected with the same Validation
/// error (the trim check in `validate_and_normalize`).
#[tokio::test]
async fn preview_empty_or_whitespace_text_is_rejected() {
    for text in ["", "   \n\t  "] {
        let request = ExportRequest {
            text: text.to_string(),
            ..default_request()
        };
        let result = documents_render_preview_images(request).await;
        assert!(result.is_err(), "{text:?} must be rejected");
        let msg = result.unwrap_err().to_string();
        assert!(
            msg.contains("Cannot export empty document"),
            "expected the shared empty-text error for {text:?}, got: {msg}"
        );
    }
}

/// Unknown templateId deserializes to Classic (serde fallback) — the preview
/// command must NOT error on an unknown id.
#[tokio::test]
async fn preview_unknown_template_id_falls_back_to_classic() {
    // Construct via JSON round-trip to exercise the serde-tolerant Deserialize.
    let json = serde_json::json!({
        "text": FIXTURE_RESUME,
        "format": "pdf",
        "documentType": "resume",
        "templateId": "bogus-unknown-id",
        "atsMode": false,
    });
    let request: ExportRequest =
        serde_json::from_value(json).expect("should deserialize with Classic fallback");

    assert_eq!(
        request.template_id,
        TemplateId::Classic,
        "unknown templateId must fall back to Classic before reaching the command"
    );

    // And the command itself must succeed (not error).
    let result = documents_render_preview_images(request)
        .await
        .expect("unknown templateId must not error — Classic fallback renders successfully");
    assert!(!result.pages.is_empty());
}

// ── documents_export_document (existing surface, matching error path) ─────────

/// Confirm the export command uses the SAME empty-text error so the two
/// commands stay in lock-step if `validate_and_normalize` is changed.
#[tokio::test]
async fn export_empty_text_error_matches_preview_error() {
    let mk_request = |text: &str| ExportRequest {
        text: text.to_string(),
        ..default_request()
    };

    let export_err = documents_export_document(mk_request(""))
        .await
        .expect_err("export must reject empty text");
    let preview_err = documents_render_preview_images(mk_request(""))
        .await
        .expect_err("preview must reject empty text");

    // Both must carry the same human-readable fragment.
    assert!(
        export_err
            .to_string()
            .contains("Cannot export empty document"),
        "export error: {export_err}"
    );
    assert!(
        preview_err
            .to_string()
            .contains("Cannot export empty document"),
        "preview error: {preview_err}"
    );
}

// ── validate_and_normalize completes a body-only cover letter (Stage 1) ───────

/// The core fix: a body-only cover letter (no salutation, no sign-off — the
/// exact shape the staged pipeline emits per its own prompt) is completed at
/// the shared export boundary, so PDF, DOCX and the live preview all inherit
/// the fix from this one call site.
#[test]
fn validate_and_normalize_completes_a_body_only_cover_letter() {
    let mut request = ExportRequest {
        text: "I am writing to express my interest in this role.".to_string(),
        document_type: DocumentType::CoverLetter,
        meta: Some(GenerationMeta {
            candidate_name: Some("Jane Smith".to_string()),
            job_title: None,
            company_name: None,
            target_language: None,
        }),
        locale: Some("us".to_string()),
        ..default_request()
    };

    validate_and_normalize(&mut request).expect("validate_and_normalize should succeed");

    assert!(
        request.text.starts_with("Dear Hiring Manager,"),
        "got: {:?}",
        request.text
    );
    assert!(
        request.text.trim_end().ends_with("Sincerely,\nJane Smith"),
        "got: {:?}",
        request.text
    );
}

/// `meta.candidate_name: Some("")` must fall through to the attached
/// `ContactProfile`'s name for the LETTER sign-off too, not just the
/// filename — both call sites route through the same `ExportRequest::candidate_name`
/// helper, so this pins that they stay in lockstep.
#[test]
fn validate_and_normalize_signs_off_with_contact_profile_when_meta_name_is_blank() {
    use crate::contact_profile::ContactProfile;

    let mut request = ExportRequest {
        text: "I am writing to express my interest in this role.".to_string(),
        document_type: DocumentType::CoverLetter,
        meta: Some(GenerationMeta {
            candidate_name: Some(String::new()),
            job_title: None,
            company_name: None,
            target_language: None,
        }),
        locale: Some("us".to_string()),
        contact: Some(ContactProfile {
            full_name: Some("Jane Smith".to_string()),
            ..Default::default()
        }),
        ..default_request()
    };

    validate_and_normalize(&mut request).expect("validate_and_normalize should succeed");

    assert!(
        request.text.trim_end().ends_with("Sincerely,\nJane Smith"),
        "must sign off with the contact profile's name, not blank: {:?}",
        request.text
    );
}

/// The gate is `document_type == CoverLetter` — a résumé request must never
/// run the letter-completion pass.
#[test]
fn validate_and_normalize_leaves_a_resume_untouched_by_letter_completion() {
    let mut request = ExportRequest {
        text: "Some résumé body text with no salutation at all.".to_string(),
        locale: Some("us".to_string()),
        ..default_request()
    };
    let original = request.text.clone();

    validate_and_normalize(&mut request).expect("validate_and_normalize should succeed");

    assert_eq!(
        request.text, original,
        "a résumé request must not gain a salutation/sign-off"
    );
}

#[test]
fn a_plain_text_export_records_no_template_and_a_formatted_one_records_its_wire_id() {
    assert_eq!(
        recordable_template(TemplateId::Atelier, ExportFormat::Txt),
        None
    );
    for format in [ExportFormat::Pdf, ExportFormat::Docx] {
        assert_eq!(
            recordable_template(TemplateId::Atelier, format).as_deref(),
            Some("atelier")
        );
    }
}

/// Runs `write_then_record` against `path`, returning every `(generation id, template)` recorded.
fn run_write_then_record(
    path: &std::path::Path,
    generation_id: Option<&str>,
    format: ExportFormat,
) -> (AppResult<()>, Vec<(String, String)>) {
    let mut recorded = Vec::new();
    let res = write_then_record(
        path,
        b"bytes",
        generation_id,
        TemplateId::Atelier,
        format,
        |gid, tpl| recorded.push((gid.to_string(), tpl.to_string())),
    );
    (res, recorded)
}

#[test]
fn a_saved_pdf_records_the_template_on_the_generation_id() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("r.pdf");
    let (res, recorded) = run_write_then_record(&path, Some("g1"), ExportFormat::Pdf);
    res.unwrap();
    assert_eq!(std::fs::read(&path).unwrap(), b"bytes");
    assert_eq!(recorded, [("g1".to_string(), "atelier".to_string())]);
}

#[test]
fn a_failed_write_records_nothing() {
    let dir = tempfile::tempdir().unwrap();
    // A directory path cannot be written as a file.
    let (res, recorded) = run_write_then_record(dir.path(), Some("g1"), ExportFormat::Pdf);
    assert!(res.is_err());
    assert!(
        recorded.is_empty(),
        "template must stay unchanged on a write failure"
    );
}

#[test]
fn a_txt_save_or_a_missing_generation_id_records_nothing() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("r.txt");
    let (res, recorded) = run_write_then_record(&path, Some("g1"), ExportFormat::Txt);
    res.unwrap();
    assert!(recorded.is_empty());
    for gid in [None, Some("  ")] {
        let (res, recorded) = run_write_then_record(&path, gid, ExportFormat::Pdf);
        res.unwrap();
        assert!(recorded.is_empty());
    }
}
