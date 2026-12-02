//! Registrable-domain (eTLD+1) matching on the Public Suffix List.

use std::net::IpAddr;

/// `shop.acme.co.uk` → `acme.co.uk`; `foo.github.io` → `foo.github.io` (private
/// suffixes count). `None` for IP literals and for hosts that are a bare suffix.
fn registrable_opt(host: &str) -> Option<String> {
    let h = host.trim().trim_end_matches('.').to_ascii_lowercase();
    if h.parse::<IpAddr>().is_ok() || h.starts_with('[') {
        return None;
    }
    psl::domain_str(&h).map(str::to_string)
}

/// Registrable domain of `host`, or the lowercased host itself when it has none
/// (IP literal, `localhost`, a bare suffix).
pub(crate) fn registrable(host: &str) -> String {
    registrable_opt(host).unwrap_or_else(|| host.trim().trim_end_matches('.').to_ascii_lowercase())
}

/// Whether two hosts belong to the same company: the same registrable domain
/// (`zv.fraunhofer.de` ~ `fraunhofer.de`; `x@co.uk` is NOT `shop.acme.co.uk`).
pub(crate) fn related_domain(a: &str, b: &str) -> bool {
    matches!((registrable_opt(a), registrable_opt(b)), (Some(x), Some(y)) if x == y)
}

#[cfg(test)]
mod tests;
