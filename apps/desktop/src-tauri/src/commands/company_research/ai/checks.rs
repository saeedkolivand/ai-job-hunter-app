//! Deterministic post-checks of model output that a prompt alone does not guarantee.

use whatlang::{detect, Lang};

use crate::company_contacts::research::Fit;

/// A hook that opens with a first-person pronoun (en/de) is written in the
/// company's own voice, not as a fact an applicant can cite.
pub(super) fn in_company_voice(hook: &str) -> bool {
    let first = hook
        .split(|c: char| !c.is_alphabetic())
        .find(|w| !w.is_empty())
        .map(str::to_lowercase);
    first.is_some_and(|w| {
        matches!(w.as_str(), "we" | "our" | "us" | "wir" | "uns") || w.starts_with("unser")
    })
}

fn confident(text: &str) -> Option<Lang> {
    detect(text).filter(|i| i.is_reliable()).map(|i| i.lang())
}

/// The résumé's language name when the fit is confidently written in another
/// one (both sides must be reliably detected), else `None`.
pub(super) fn fit_language_fix(resume: &str, fit: &Fit) -> Option<&'static str> {
    let written = std::iter::once(fit.angle.as_str())
        .chain(fit.overlaps.iter().map(String::as_str))
        .chain(fit.gaps.iter().map(String::as_str))
        .collect::<Vec<_>>()
        .join(". ");
    let (wanted, got) = (confident(resume)?, confident(&written)?);
    (wanted != got).then(|| wanted.eng_name())
}
