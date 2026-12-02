//! Pre-pass shape validation of a backup bundle.

use super::{ARRAY_SECTIONS, OBJECT_SECTIONS};
use serde_json::Value;

/// Structurally validate every section that is present in `stores`, returning
/// `Err(message)` for the first section whose top-level shape does not match what
/// its store's `import` requires. Runs BEFORE any store is mutated so a malformed
/// bundle aborts the restore without clearing a store. Only checks presence +
/// top-level shape (array vs object); deep per-record validation happens
/// atomically inside each store's transactional `import`.
pub(super) fn validate_sections(stores: &Value) -> crate::error::AppResult<()> {
    for key in ARRAY_SECTIONS {
        if let Some(section) = stores.get(*key) {
            if !section.is_array() {
                return Err(crate::error::AppError::Validation(format!(
                    "section '{key}' must be a JSON array"
                )));
            }
        }
    }
    for key in OBJECT_SECTIONS {
        if let Some(section) = stores.get(*key) {
            if !section.is_object() {
                return Err(crate::error::AppError::Validation(format!(
                    "section '{key}' must be a JSON object"
                )));
            }
        }
    }
    Ok(())
}
