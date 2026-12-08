//! `sp-line` (`_scale.typ`, #1646): a wrapped skills/runs item's own lines sit
//! closer together than the gap to the next item. Measured off the rendered SVG
//! (text-run baselines), so reverting `sp-line` to a small fixed gap fails it.

use crate::export::pdf::generate_preview_svg;
use crate::export::types::{DocumentType, ExportFormat, ExportRequest, LetterLayout, TemplateId};

fn request(template_id: TemplateId) -> ExportRequest {
    let wrapped = format!(
        "Languages: {}",
        "Rust, TypeScript, PostgreSQL, Kubernetes, ".repeat(12)
    );
    ExportRequest {
        text: format!(
            "Jane Doe\njane@example.com\n\nSKILLS\n{wrapped}\nFrameworks: React, Axum\nTools: Git, Docker\n"
        ),
        format: ExportFormat::Pdf,
        document_type: DocumentType::Resume,
        template_id,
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

/// Absolute baseline y of every text line, in document order. Walks the `<g>`
/// nesting accumulating `translate(x y)`; a `matrix(1 0 0 -1 0 b)` group is a
/// text line whose baseline is the accumulated offset plus `b`.
fn baselines(svg: &str) -> Vec<f32> {
    let (mut stack, mut out) = (vec![0.0_f32], Vec::new());
    for tag in svg.split('<').skip(1) {
        let tag = tag.split('>').next().unwrap_or("");
        let cur = *stack.last().unwrap();
        if tag == "/g" {
            stack.pop();
        } else if tag.starts_with("g ") || tag == "g" {
            let t = tag
                .split("transform=\"")
                .nth(1)
                .and_then(|r| r.split('"').next())
                .unwrap_or("");
            let nums = |p: &str| -> Vec<f32> {
                t.strip_prefix(p)
                    .map(|v| v.split([' ', ')']).filter_map(|n| n.parse().ok()).collect())
                    .unwrap_or_default()
            };
            if let Some(&y) = nums("translate(").get(1) {
                stack.push(cur + y);
            } else {
                if let Some(&b) = nums("matrix(1 0 0 -1 0 ").first() {
                    out.push(cur + b);
                }
                stack.push(cur);
            }
        }
    }
    out
}

fn assert_item_gap_exceeds_line_gap(id: TemplateId) {
    let svg = generate_preview_svg(&request(id))
        .expect("preview")
        .join("\n");
    let b = baselines(&svg);
    let n = b.len();
    assert!(n >= 6, "{id:?}: too few text lines ({n})");
    // Tail = [.. wrapped line, wrapped line (last), Frameworks, Tools].
    let (intra, to_next) = (b[n - 3] - b[n - 4], b[n - 2] - b[n - 3]);
    assert!(
        to_next > intra + 1.0,
        "{id:?}: gap to next item ({to_next}pt) must exceed the wrapped item's own line gap ({intra}pt)"
    );
}

#[test]
fn single_column_separates_items_more_than_wrapped_lines() {
    assert_item_gap_exceeds_line_gap(TemplateId::SwissMinimal);
}

#[test]
fn lebenslauf_separates_items_more_than_wrapped_lines() {
    assert_item_gap_exceeds_line_gap(TemplateId::Lebenslauf);
}
