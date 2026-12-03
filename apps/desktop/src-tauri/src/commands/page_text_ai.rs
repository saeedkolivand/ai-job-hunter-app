//! Shared plumbing for AI prompts over untrusted company page text (OWASP LLM01):
//! the provider choice (local Ollama when reachable, else the user's active
//! provider unless it is a CLI agent, whose tools make page text an injection
//! risk), the ONE-attempt JSON call, and the page cap both the contact name step
//! (`company_contacts_lookup::ai_names`) and company research use.

use serde_json::Value;
use tauri::{AppHandle, Manager};
use tokio::time::{timeout_at, Instant};

use crate::ai_config::{ActiveAiConfig, AiConfigStore, StageOverride};
use crate::commands::ai_provider::ProviderId;
use crate::company_contacts::lookup::PageText;
use crate::error::{AppError, AppResult};
use crate::pipeline::Completer;

/// The pages a model is shown: non-blank, at most `max_pages`, each cut to
/// `page_cap` chars. The index in this list is what an answer cites.
pub(crate) fn capped_pages(
    pages: &[PageText],
    max_pages: usize,
    page_cap: usize,
) -> Vec<(&str, String)> {
    pages
        .iter()
        .filter(|p| !p.text.trim().is_empty())
        .take(max_pages)
        .map(|p| (p.url.as_str(), p.text.chars().take(page_cap).collect()))
        .collect()
}

/// Which model answers. Pure data so the selection is unit-testable.
#[derive(Debug, PartialEq, Eq)]
pub(crate) enum Pick {
    /// Local Ollama (page text stays on the machine).
    Local {
        model: String,
        context_window: Option<u32>,
    },
    /// The user's active generation provider.
    Active,
    None,
}

/// The configured local Ollama model (and its window), if any.
pub(crate) fn local_candidate(cfg: &ActiveAiConfig) -> Option<(String, Option<u32>)> {
    let row = cfg.providers.get("ollama")?;
    let model = row
        .model
        .as_deref()
        .map(str::trim)
        .filter(|m| !m.is_empty())?;
    Some((model.to_string(), row.context_window))
}

/// `qwen3` and `qwen3:latest` are the same Ollama model.
fn base(n: &str) -> &str {
    n.strip_suffix(":latest").unwrap_or(n)
}

/// Local-first: a configured Ollama whose OWN configured model answered the
/// health probe (`reachable` = the listed chat model it reported) wins; otherwise
/// the active provider; otherwise none. `reachable_model` falls back to "the first
/// installed chat model" when the configured one is missing or embedding-only; that
/// would silently run page text on a model the user never chose for this, so a
/// mismatch counts as unavailable.
pub(crate) fn choose(cfg: &ActiveAiConfig, reachable: Option<&str>) -> Pick {
    if let (Some((model, ctx)), Some(up)) = (local_candidate(cfg), reachable) {
        if base(up) == base(&model) {
            return Pick::Local {
                model: up.to_string(),
                context_window: ctx,
            };
        }
    }
    match cfg.active_provider.as_deref().map(str::trim) {
        // CLI agents keep file/command tools even one-shot: page text (untrusted)
        // could steer them (LLM01/LLM06), so they never see it.
        Some(p) if ProviderId::parse(p).is_ok_and(|id| id.is_cli_agent()) => Pick::None,
        Some(p) if !p.is_empty() => Pick::Active,
        _ => Pick::None,
    }
}

/// The provider for prompts over untrusted page text (see the module doc):
/// local Ollama when reachable, else the active provider unless it is a CLI
/// agent. `Ok(None)` = none usable; `Err` = the chosen one could not be built.
pub(crate) async fn page_text_completer(
    app: &AppHandle,
    deadline: Instant,
) -> AppResult<Option<Completer>> {
    let cfg = app.state::<AiConfigStore>().active_config();
    let probed = match local_candidate(&cfg) {
        Some((model, _)) => {
            let probe = crate::commands::ai_provider::ollama::reachable_model(Some(&model));
            match timeout_at(deadline, probe).await {
                Ok((true, found)) => found,
                _ => None,
            }
        }
        None => None,
    };
    match choose(&cfg, probed.as_deref()) {
        Pick::None => Ok(None),
        // `from_active` re-reads the store and the probe above awaited: a provider
        // switched to a CLI agent meanwhile must not get page text. No await
        // between this re-check and the build.
        Pick::Active => match choose(&app.state::<AiConfigStore>().active_config(), None) {
            Pick::Active => Completer::from_active(app).map(Some),
            _ => Ok(None),
        },
        Pick::Local {
            model,
            context_window,
        } => Completer::from_override_row(
            app,
            StageOverride {
                provider: "ollama".to_string(),
                model,
                context_window,
            },
        )
        .map(Some),
    }
}

/// ONE provider attempt returning the parsed JSON. `complete`, not
/// `complete_json`: that one retries on a network break and re-asks on a parse
/// failure (up to 3 charged round-trips).
pub(crate) async fn ask_json(
    c: &Completer,
    system: String,
    user: String,
    max_tokens: u32,
) -> AppResult<Value> {
    c.charge_daily()?;
    let raw = c
        .complete_capped(&system, &user, Some(0.0), Some(max_tokens), c.low_effort())
        .await?;
    crate::pipeline::json::parse::<Value>(&raw).map_err(|e| AppError::Parse(e.to_string()))
}

pub(crate) fn norm(s: &str) -> String {
    s.split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_lowercase()
}

/// `needle` occurs in `hay` with `ok_before`/`ok_after` true for the neighbouring
/// chars (start/end of `hay` always qualify). `ok_after` also sees the char after.
pub(crate) fn found_bounded(
    hay: &str,
    needle: &str,
    ok_before: impl Fn(char) -> bool,
    ok_after: impl Fn(char, Option<char>) -> bool,
) -> bool {
    if needle.is_empty() {
        return false;
    }
    hay.match_indices(needle).any(|(i, m)| {
        let before = hay[..i].chars().next_back();
        let mut rest = hay[i + m.len()..].chars();
        let (a1, a2) = (rest.next(), rest.next());
        before.is_none_or(&ok_before) && a1.is_none_or(|c| ok_after(c, a2))
    })
}

/// Word-boundary containment on already-normalised (lowercase, single-spaced) text.
pub(crate) fn contains_words(hay: &str, needle: &str) -> bool {
    found_bounded(
        hay,
        needle,
        |c| !c.is_alphanumeric(),
        |c, _| !c.is_alphanumeric(),
    )
}
