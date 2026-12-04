//! Deterministic post-checks of model output that a prompt alone does not guarantee.

use whatlang::{detect, Lang};

use crate::company_contacts::research::Fit;

/// A hook that says "we"/"our"/"us" (en/de) anywhere is written in the company's
/// own voice, not as a fact an applicant can cite. `us` only counts lowercase,
/// so "the US market" stays valid.
pub(super) fn in_company_voice(hook: &str) -> bool {
    hook.split(|c: char| !c.is_alphabetic())
        .filter(|w| !w.is_empty())
        .any(|w| {
            w == "us"
                || matches!(
                    w.to_lowercase().as_str(),
                    "we" | "our" | "ours" | "wir" | "uns"
                )
                || w.to_lowercase().starts_with("unser")
        })
}

fn confident(text: &str) -> Option<Lang> {
    detect(text).filter(|i| i.is_reliable()).map(|i| i.lang())
}

/// The résumé's language name when the fit is confidently written in another
/// one, else `None`. The angle decides alone (English overlaps must not mask it);
/// an angle too short to detect falls back to the joined text.
pub(super) fn fit_language_fix(resume: &str, fit: &Fit) -> Option<&'static str> {
    let written = std::iter::once(fit.angle.as_str())
        .chain(fit.overlaps.iter().map(String::as_str))
        .chain(fit.gaps.iter().map(String::as_str))
        .collect::<Vec<_>>()
        .join(". ");
    let (wanted, got) = (
        confident(resume)?,
        confident(&fit.angle).or_else(|| confident(&written))?,
    );
    (wanted != got).then(|| wanted.eng_name())
}
