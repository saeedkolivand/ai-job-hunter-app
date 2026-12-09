//! Write-boundary clamps for the free-text columns of the job preferences row.

/// Byte cap on `salary_expectation` — this is free text, not a bounded enum,
/// so the store clamps it the same way `extension_bridge`'s own verb caps
/// clamp untrusted/renderer-supplied strings (`answers_suggest::clamp_bytes`
/// et al.), rather than trusting the renderer's own zod `.optional()` (no
/// length cap there) to always be the one write path.
pub(super) const MAX_SALARY_EXPECTATION_BYTES: usize = 200;

/// Per-entry byte cap on an extra agency company name (same discipline as
/// [`MAX_SALARY_EXPECTATION_BYTES`]).
pub(super) const MAX_AGENCY_COMPANY_BYTES: usize = 200;
/// Cap on how many extra agency company names are stored — bounds a
/// looping/XSS'd renderer from ballooning the single JSON column.
pub(super) const MAX_EXTRA_AGENCY_COMPANIES: usize = 500;

/// Clamp `s` to at most `max` bytes, cutting on a UTF-8 char boundary — same
/// discipline as `extension_bridge::answers_suggest::clamp_bytes`.
pub(super) fn clamp_bytes(mut s: String, max: usize) -> String {
    if s.len() <= max {
        return s;
    }
    let mut end = max;
    while end > 0 && !s.is_char_boundary(end) {
        end -= 1;
    }
    s.truncate(end);
    s
}

/// Normalize an untrusted extra-agency list at the write boundary: drop blank
/// entries, clamp each to [`MAX_AGENCY_COMPANY_BYTES`], and cap the list to
/// [`MAX_EXTRA_AGENCY_COMPANIES`]. `None`/all-blank collapses to `None` so an
/// empty list is stored as SQL NULL, not `"[]"`.
pub(super) fn clamp_agency_list(list: Option<Vec<String>>) -> Option<Vec<String>> {
    let cleaned: Vec<String> = list?
        .into_iter()
        .map(|s| clamp_bytes(s.trim().to_string(), MAX_AGENCY_COMPANY_BYTES))
        .filter(|s| !s.is_empty())
        .take(MAX_EXTRA_AGENCY_COMPANIES)
        .collect();
    (!cleaned.is_empty()).then_some(cleaned)
}
