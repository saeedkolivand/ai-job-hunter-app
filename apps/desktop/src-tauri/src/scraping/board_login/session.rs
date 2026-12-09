//! Which boards have a sign-in window open right now, and the "I'm done" signal.
//! Lives in the backend so the UI can read it back after navigating away.

use std::collections::HashMap;
use std::sync::{Arc, LazyLock};

use parking_lot::Mutex;
use tokio::sync::Notify;

static OPEN: LazyLock<Mutex<HashMap<String, Arc<Notify>>>> = LazyLock::new(Default::default);

/// Releases the board's slot when dropped (also on error and cancellation).
pub(crate) struct OpenGuard(String);

impl Drop for OpenGuard {
    fn drop(&mut self) {
        OPEN.lock().remove(&self.0);
    }
}

/// Claim the board's sign-in slot; `None` when a window is already open.
pub(crate) fn begin(board_id: &str) -> Option<(OpenGuard, Arc<Notify>)> {
    let mut open = OPEN.lock();
    if open.contains_key(board_id) {
        return None;
    }
    let done = Arc::new(Notify::new());
    open.insert(board_id.to_string(), done.clone());
    Some((OpenGuard(board_id.to_string()), done))
}

/// True while the board's sign-in window is open.
pub fn is_open(board_id: &str) -> bool {
    OPEN.lock().contains_key(board_id)
}

/// The user says they finished signing in. False when no window is open.
pub fn request_finish(board_id: &str) -> bool {
    match OPEN.lock().get(board_id) {
        Some(done) => {
            done.notify_one();
            true
        }
        None => false,
    }
}

#[cfg(test)]
mod tests;
