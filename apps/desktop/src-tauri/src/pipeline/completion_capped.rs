//! [`Completer::complete_capped`]: the effort-aware text call with an output cap.

use super::call_notes::begin_call;
use super::completer::Completer;
use super::completion::text_request;
use crate::error::AppResult;

impl Completer {
    /// [`complete_with_effort`](Self::complete_with_effort) with an output
    /// `max_tokens` cap (reasoning tokens count against it). Same spend contract:
    /// the provider's real usage is recorded before returning.
    pub async fn complete_capped(
        &self,
        system: &str,
        user: &str,
        temperature: Option<f64>,
        max_tokens: Option<u32>,
        effort: Option<&str>,
    ) -> AppResult<String> {
        let req = text_request(
            &self.model,
            system,
            user,
            temperature,
            max_tokens,
            self.context_window,
            effort,
        );
        let started = begin_call();
        let (text, usage) = self.or_note(
            effort,
            started,
            self.strip_secrets(self.provider.complete_with_effort(&self.app, &req).await),
        )?;
        self.record_spend(usage, effort, started);
        Ok(text)
    }
}
