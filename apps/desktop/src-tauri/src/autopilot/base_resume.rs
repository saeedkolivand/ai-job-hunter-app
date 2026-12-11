//! The base résumés (ADR-055) a run scores against and the AI notes are grounded in: a snapshot of
//! [`DocumentStore::base_set`](crate::documents::DocumentStore::base_set), the one definition of
//! which résumés those are.

use super::FoundJob;
use crate::documents::{DocumentRecord, DocumentStore};

/// The base résumés with usable text, oldest first. Read once per run (or per list) so every
/// job in it sees the same set.
#[derive(Debug, Clone, Default)]
pub struct BaseResumes(Vec<DocumentRecord>);

impl BaseResumes {
    /// `docs` without the ones whose text is blank: nothing can be scored or grounded in those.
    pub fn new(docs: Vec<DocumentRecord>) -> Self {
        Self(
            docs.into_iter()
                .filter(|d| !d.text.trim().is_empty())
                .collect(),
        )
    }

    /// The current base set of `store`.
    pub fn load(store: &DocumentStore) -> Self {
        Self::new(store.base_set())
    }

    /// One résumé of this text, for a test that only needs "some résumé".
    #[cfg(test)]
    pub fn single(text: &str) -> Self {
        Self::new(vec![DocumentRecord::from_import(
            "cv".into(),
            None,
            text.into(),
        )])
    }

    pub fn docs(&self) -> &[DocumentRecord] {
        &self.0
    }

    pub fn is_empty(&self) -> bool {
        self.0.is_empty()
    }

    /// The text a job's note is grounded in and stamped against: its own base résumé, else (a
    /// record from before base résumés, or one since unmarked) the first base résumé, else `""`.
    pub fn text_for(&self, job: &FoundJob) -> &str {
        job.base_resume_id
            .as_deref()
            .and_then(|id| self.0.iter().find(|d| d.id == id))
            .or_else(|| self.0.first())
            .map_or("", |d| d.text.as_str())
    }
}

#[cfg(test)]
mod tests;
