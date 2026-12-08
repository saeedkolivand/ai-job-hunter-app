//! Generated IPC request types.
//!
//! Files in this module are emitted by `pnpm gen:ipc` from the Zod schemas in
//! `packages/shared/src/schemas`. Do not edit them by hand — change the schema
//! and regenerate. CI runs `pnpm gen:ipc --check` to catch drift.

pub mod achievement_facts;
pub mod ai;
pub mod ai_intents;
pub mod ai_timeouts;
pub mod applications;
pub mod autopilot;
pub mod board_ids;
pub mod context_window;
pub mod date_filters;
pub mod dedup;
pub mod discovery;
pub mod documents;
pub mod event_payloads;
#[cfg(test)]
mod event_payloads_test;
pub mod events;
#[cfg(test)]
mod events_test;
pub mod generation_depths;
pub mod help;
pub mod match_tiers;
pub mod matching;
pub mod provider_slots;
pub mod referrals;
pub mod resume;
pub mod resume_pipeline;
pub mod scrape;
pub mod search_caps;
