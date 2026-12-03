//! Whether a GitHub organisation or job-board slug found on the company's site
//! belongs to THIS company. A site links many accounts (a partner, a customer,
//! a guest post), and showing another company's repos or roles as ours is worse
//! than showing none, so a candidate is accepted only when it matches the
//! company's name or its website's registrable-domain label.

use reqwest::Url;

use crate::company_contacts::lookup::{is_root_site, normalize_name, registrable_domain_of};

/// Shortest key that may match by prefix (`ab` must not claim `abbott`).
const MIN_PREFIX: usize = 4;

/// Tails that still name the same company once the key is stripped.
const SUFFIXES: &[&str] = &[
    "inc",
    "corp",
    "co",
    "ltd",
    "llc",
    "gmbh",
    "ag",
    "se",
    "sa",
    "plc",
    "bv",
    "oy",
    "kg",
    "ug",
    "group",
    "hq",
    "careers",
    "jobs",
    "labs",
    "crm",
    "tech",
    "software",
    "official",
    "eng",
    "engineering",
    "dev",
    "oss",
    "opensource",
    "io",
];

pub(crate) struct Identity(Vec<String>);

/// Lowercase alphanumerics only: `Acme-Corp`, `acme_corp` and `acme corp` agree.
fn compact(s: &str) -> String {
    s.chars()
        .filter(|c| c.is_alphanumeric())
        .flat_map(char::to_lowercase)
        .collect()
}

impl Identity {
    /// Keys from the company name (legal forms dropped) and the website's domain
    /// label. A website that is not a bare domain (`jobs.lever.co/acme`) is a page
    /// on someone else's platform: its domain says nothing about the company.
    pub(super) fn new(company_name: &str, website: &Url) -> Self {
        let label = Some(website)
            .filter(|u| is_root_site(u))
            .and_then(|u| registrable_domain_of(u.as_str()))
            .and_then(|d| d.split('.').next().map(str::to_string))
            .unwrap_or_default();
        Self::keyed(company_name, &label)
    }

    /// Keys from the company name alone: whether a domain label could be this company's.
    pub(crate) fn named(company_name: &str) -> Self {
        Self::keyed(company_name, "")
    }

    fn keyed(company_name: &str, label: &str) -> Self {
        let mut keys: Vec<String> = [compact(&normalize_name(company_name)), compact(label)]
            .into_iter()
            .filter(|k| k.chars().count() >= 2)
            .collect();
        keys.dedup();
        Self(keys)
    }

    /// `candidate` equals a key, or is a key (of at least [`MIN_PREFIX`] chars)
    /// plus a recognised [`SUFFIXES`] word (`acme-corp`, `acmeinc`, `gitlabcrm`);
    /// any other tail (`acmeventures`) is a different company.
    pub(crate) fn accepts(&self, candidate: &str) -> bool {
        let c = compact(candidate);
        self.0.iter().any(|k| {
            c == *k
                || (k.chars().count() >= MIN_PREFIX
                    && c.strip_prefix(k.as_str())
                        .is_some_and(|tail| SUFFIXES.contains(&tail)))
        })
    }
}

#[cfg(test)]
mod tests;
