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
use crate::documents::{DocumentRecord, DocumentStore, MAX_TITLE_CHARS};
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
    /// Texts whose document is in the library but whose record could not be saved cleared; they
    /// stay pending and the next load matches the document instead of importing again.
    pub uncleared: usize,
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
        // The store repairs mojibake on insert, so compare (and import) the repaired text: a retry
        // after a crash between insert and clear must match the document it stored.
        let text = crate::extraction::pdf::repair_utf16_mojibake(
            ap.legacy_resume_text.as_deref().unwrap_or_default(),
        );
        let text = text.trim();
        if text.is_empty() {
            // Nothing to import; just drop the husk.
            if !store.clear_legacy_resume_text(&ap.id) {
                outcome.uncleared += 1;
            }
            continue;
        }
        match mark_or_import(docs, &mut library, &ap.name, text) {
            Ok(created) => {
                if !store.clear_legacy_resume_text(&ap.id) {
                    outcome.uncleared += 1;
                }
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
    // A legacy name can be huge; `set_title` refuses anything over the cap, so migrate within it.
    let name: String = name.chars().take(MAX_TITLE_CHARS).collect();
    let name = if name.is_empty() {
        FALLBACK_TITLE.to_string()
    } else {
        name
    };
    let mut record = DocumentRecord::from_import(name, None, text.to_string());
    docs.insert(&record)?;
    // Inserted: from here a retry matches this document instead of importing a second copy.
    record.is_base = true;
    library.push(record.clone());
    docs.set_base(&record.id, true)?;
    Ok(true)
}

impl AutopilotStore {
    /// Drop the legacy résumé text from one record and persist. `false` when the write failed: the
    /// text then stays pending (cache untouched) so the next load retries.
    fn clear_legacy_resume_text(&self, id: &str) -> bool {
        let mut map = self.load();
        let Some(ap) = map.get_mut(id) else {
            return true;
        };
        ap.legacy_resume_text = None;
        if let Err(e) = self.write_to_disk(&map) {
            log::warn!(
                "[autopilot] could not clear an imported résumé text; will retry: {}",
                sanitize_reason(&e.to_string())
            );
            return false;
        }
        *self.cache.lock() = Some(map);
        true
    }
}

#[cfg(test)]
mod tests;
