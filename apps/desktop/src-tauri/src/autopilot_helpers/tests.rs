//! Tests for `autopilot_helpers`, split by topic under the R8 LOC cap: [`diagnostics`] and the
//! log-reason [`redaction`] it leans on (plus its [`debug_wrapper`] path case), the AI [`notes`]
//! loop, and [`watched_companies`].

mod debug_wrapper;
mod diagnostics;
mod fit_notes;
mod language_skip;
mod notes;
mod redaction;
mod watched_companies;
