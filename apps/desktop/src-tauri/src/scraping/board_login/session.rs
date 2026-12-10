//! Which boards have a sign-in in flight, and the "I'm done" signal.
//! Lives in the backend so the UI can read it back after navigating away.
//!
//! A sign-in has two phases: the window is open (Done is accepted, the UI
//! shows Done) and the read-back after it. The slot is held for both so a
//! second Connect can't start against a profile still being read.

use std::collections::HashMap;
use std::sync::{Arc, LazyLock};

use parking_lot::Mutex;
use tokio::sync::Notify;

struct Slot {
    done: Arc<Notify>,
    window_open: bool,
}

static OPEN: LazyLock<Mutex<HashMap<String, Slot>>> = LazyLock::new(Default::default);

/// Releases the board's slot when dropped (also on error and cancellation).
pub(crate) struct OpenGuard(String);

impl OpenGuard {
    /// The window phase is over: Done is no longer accepted, the slot stays
    /// held until the guard drops.
    pub(crate) fn end_window(&self) {
        if let Some(slot) = OPEN.lock().get_mut(&self.0) {
            slot.window_open = false;
        }
    }
}

impl Drop for OpenGuard {
    fn drop(&mut self) {
        OPEN.lock().remove(&self.0);
    }
}

/// Claim the board's sign-in slot; `None` when a sign-in is already in flight.
pub(crate) fn begin(board_id: &str) -> Option<(OpenGuard, Arc<Notify>)> {
    let mut open = OPEN.lock();
    if open.contains_key(board_id) {
        return None;
    }
    let done = Arc::new(Notify::new());
    open.insert(
        board_id.to_string(),
        Slot {
            done: done.clone(),
            window_open: true,
        },
    );
    Some((OpenGuard(board_id.to_string()), done))
}

/// True while the board's sign-in window is open (what the UI reports as
/// `signingIn`); false during the read-back that follows.
pub fn is_open(board_id: &str) -> bool {
    OPEN.lock().get(board_id).is_some_and(|s| s.window_open)
}

/// The user says they finished signing in. False unless the window is open.
pub fn request_finish(board_id: &str) -> bool {
    match OPEN.lock().get(board_id) {
        Some(slot) if slot.window_open => {
            slot.done.notify_one();
            true
        }
        _ => false,
    }
}

#[cfg(test)]
mod tests;
