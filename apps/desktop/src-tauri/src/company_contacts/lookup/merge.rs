//! Merging contact candidates from every source into one deduplicated list.

use std::collections::HashMap;

use super::extract::{is_generic, ContactKind, LookupContact};

/// Hard cap on the merged list (the renderer shows it all).
pub(crate) const MAX_CONTACTS: usize = 200;

fn dedupe_key(c: &LookupContact) -> String {
    match (&c.email, &c.name) {
        (Some(e), _) => format!("e:{e}"),
        (None, Some(n)) => format!("n:{}", n.to_lowercase()),
        (None, None) => String::new(),
    }
}

/// A named contact is a person unless its address is a generic mailbox.
fn is_person(c: &LookupContact) -> bool {
    let local = c.email.as_deref().and_then(|e| e.split('@').next());
    c.name.is_some() && local.is_none_or(|l| !is_generic(l))
}

/// Merge candidates by email, then by lowercased name. The first occurrence
/// wins; later ones only fill its missing name/role/email/confidence/
/// verification, and every key of a merged candidate (its email, its name) is
/// registered so a third candidate carrying either still lands on the same row.
/// Persons come before inboxes (stable otherwise); at most [`MAX_CONTACTS`].
pub(crate) fn merge(all: Vec<LookupContact>) -> Vec<LookupContact> {
    let mut seen: HashMap<String, usize> = HashMap::new();
    let mut out: Vec<LookupContact> = Vec::new();
    for c in all {
        let key = dedupe_key(&c);
        if key.is_empty() {
            continue;
        }
        // An email-less person may match an emailed one by name.
        let name_key = c.name.as_ref().map(|n| format!("n:{}", n.to_lowercase()));
        let hit = seen
            .get(&key)
            .or_else(|| name_key.as_ref().and_then(|k| seen.get(k)))
            .copied();
        let Some(i) = hit else {
            seen.insert(key, out.len());
            if let Some(k) = name_key {
                seen.insert(k, out.len());
            }
            out.push(c);
            continue;
        };
        seen.insert(key, i);
        if let Some(k) = name_key {
            seen.entry(k).or_insert(i);
        }
        let first = &mut out[i];
        first.name = first.name.take().or(c.name);
        first.role = first.role.take().or(c.role);
        // A verification status describes one address: take it only for that address.
        let same_address = first.email.is_none() || first.email == c.email;
        first.email = first.email.take().or(c.email);
        first.confidence = first.confidence.or(c.confidence);
        if same_address {
            first.verification = first.verification.take().or(c.verification);
        }
        if is_person(first) {
            first.kind = ContactKind::Person;
        }
        if let Some(n) = &first.name {
            seen.insert(format!("n:{}", n.to_lowercase()), i);
        }
    }
    out.sort_by_key(|c| c.kind == ContactKind::Inbox);
    out.truncate(MAX_CONTACTS);
    out
}

#[cfg(test)]
mod tests;
