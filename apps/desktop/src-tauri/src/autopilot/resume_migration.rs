//! The one-shot import of the résumé text autopilots used to carry (ADR-055, decision 6).
//!
//! An autopilot's pasted `resumeText` is gone; runs score the base résumés in the library.
//! So each text still on a record either already IS a library document (that document is
//! marked base) or becomes one (titled after the autopilot, marked base). The text is then
//! cleared from the record, which is the whole idempotency story: a cleared record is never
//! looked at again, so a second pass imports nothing. A failed import leaves its text in
//! place for the next load, and cannot double-import: the retry matches the document an
//! earlier half-finished attempt already inserted.

use super::{Autopilot, AutopilotStore};
use crate::documents::{DocumentRecord, DocumentStore};
use crate::observability::sanitize_reason;

/// Title for an imported résumé whose autopilot has no name.
const FALLBACK_TITLE: &str = "Autopilot résumé";

/// What one [`import_legacy_resume_texts`] pass did.
#[derive(Debug, Default, PartialEq, Eq)]
pub struct ImportOutcome {
    /// Texts that matched an existing document, now marked base.
    pub marked: usize,
    /// Texts imported as a new base résumé.
    pub imported: usize,
    /// Texts left in place to retry on the next load.
    pub failed: usize,
}

/// Import every autopilot's legacy résumé text into `docs`, then clear it. See the module doc.
pub fn import_legacy_resume_texts(store: &AutopilotStore, docs: &DocumentStore) -> ImportOutcome {
    let mut outcome = ImportOutcome::default();
    let pending: Vec<Autopilot> = store
        .list()
        .into_iter()
        .filter(|a| a.legacy_resume_text.is_some())
        .collect();
    if pending.is_empty() {
        return outcome;
    }
    // Read once, and kept current below: two autopilots pasting the same text share one document.
    let mut library = docs.list();
    for ap in pending {
        let text = ap.legacy_resume_text.as_deref().unwrap_or_default().trim();
        if text.is_empty() {
            store.clear_legacy_resume_text(&ap.id); // nothing to import; just drop the husk
            continue;
        }
        match mark_or_import(docs, &mut library, &ap.name, text) {
            Ok(created) => {
                store.clear_legacy_resume_text(&ap.id);
                if created {
                    outcome.imported += 1;
                } else {
                    outcome.marked += 1;
                }
            }
            Err(e) => {
                outcome.failed += 1;
                log::warn!(
                    "[autopilot] could not import an autopilot's résumé text into the library; will retry: {}",
                    sanitize_reason(&e.to_string())
                );
            }
        }
    }
    outcome
}

/// Mark the library document whose trimmed text equals `text`, else import `text` as a new one
/// titled after the autopilot and mark that. `true` when a document was created.
fn mark_or_import(
    docs: &DocumentStore,
    library: &mut Vec<DocumentRecord>,
    autopilot_name: &str,
    text: &str,
) -> crate::error::AppResult<bool> {
    if let Some(existing) = library.iter_mut().find(|d| d.text.trim() == text) {
        docs.set_base(&existing.id, true)?;
        existing.is_base = true;
        return Ok(false);
    }
    let name = autopilot_name.trim();
    let name = if name.is_empty() {
        FALLBACK_TITLE
    } else {
        name
    };
    let mut record = DocumentRecord::from_import(name.to_string(), None, text.to_string());
    docs.insert(&record)?;
    // Inserted: from here a retry matches this document instead of importing a second copy.
    record.is_base = true;
    library.push(record.clone());
    docs.set_base(&record.id, true)?;
    Ok(true)
}

impl AutopilotStore {
    /// Drop the legacy résumé text from one record and persist.
    fn clear_legacy_resume_text(&self, id: &str) {
        let mut map = self.load();
        if let Some(ap) = map.get_mut(id) {
            ap.legacy_resume_text = None;
            self.save(map);
        }
    }
}

#[cfg(test)]
mod tests;
