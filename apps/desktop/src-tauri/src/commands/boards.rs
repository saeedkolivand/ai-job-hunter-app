use serde_json::{json, Value};
use tauri::{AppHandle, Manager};

use crate::events::{emit_event, BOARDS_LOGIN_STATUS};

#[tauri::command]
pub async fn boards_login_with_browser(app: AppHandle, board_id: String) -> Value {
    let data_dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| std::path::PathBuf::from("."));

    let app_clone = app.clone();
    let board_id_clone = board_id.clone();

    // Status callback that emits Tauri events
    let on_status = move |status: &str| {
        emit_event(
            &app_clone,
            BOARDS_LOGIN_STATUS,
            serde_json::json!({
                "boardId": board_id_clone,
                "status": status
            }),
        );
    };

    match crate::scraping::board_login::open_login(&data_dir, &board_id, on_status).await {
        Ok(success) => json!({ "connected": success }),
        // A fixed code, never the cause (it can contain local paths); the
        // renderer maps it to its own copy.
        Err(e) => json!({ "connected": false, "errorCode": e.code() }),
    }
}

/// "I'm done signing in": closes the open sign-in window and checks the session.
#[tauri::command]
pub fn boards_finish_login(board_id: String) -> Value {
    json!({ "success": crate::scraping::board_login::request_finish(&board_id) })
}

#[tauri::command]
pub fn boards_import_cookies(app: AppHandle, board_id: String) -> Value {
    use crate::scraping::board_login::ImportOutcome;

    let data_dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| std::path::PathBuf::from("."));

    match crate::scraping::board_login::import_cookies(&data_dir, &board_id) {
        Ok(outcome) => {
            let (label, imported) = match outcome {
                ImportOutcome::Imported(n) => ("Imported", n),
                ImportOutcome::NoSession => ("NoSession", 0),
                ImportOutcome::Undecryptable => ("Undecryptable", 0),
                ImportOutcome::BrowserNotFound => ("BrowserNotFound", 0),
            };
            json!({ "outcome": label, "imported": imported })
        }
        Err(e) => json!({ "outcome": "Error", "imported": 0, "error": e.to_string() }),
    }
}

#[tauri::command]
pub fn boards_logout(app: AppHandle, board_id: String) -> Value {
    let data_dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| std::path::PathBuf::from("."));
    crate::scraping::board_login::disconnect(&data_dir, &board_id);
    json!({ "success": true })
}

#[tauri::command]
pub fn boards_get_status(app: AppHandle, board_id: String) -> Value {
    let data_dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| std::path::PathBuf::from("."));
    // `board_id` is joined into a path: only known boards may reach the disk.
    if crate::scraping::board_login::get_config(&board_id).is_none() {
        return json!({ "connected": false, "signingIn": false });
    }
    json!({
        "connected": crate::scraping::board_login::get_status(&data_dir, &board_id),
        "signingIn": crate::scraping::board_login::is_open(&board_id),
    })
}

/// Board catalog driving the manual jobs picker — the registry is the single
/// source of truth for each board's auth tier and `listed` flag. Serialized
/// entries match `BoardCatalogEntry` in the shared IPC contract.
#[tauri::command]
pub fn boards_catalog(app: AppHandle) -> Value {
    let engine = app.state::<std::sync::Arc<crate::scraping::ScraperEngine>>();
    json!(engine.catalog())
}

/// Per-board reliability across runs (Track B1) — the LIVE verdict, re-derived
/// on every call.
///
/// Deliberately a query rather than a field on a persisted run record: the
/// verdict is cross-run state, so freezing it into an immutable run snapshot
/// would go stale (an autopilot paused after a bad run would keep reporting a
/// streak the store has since cleared) and would carry this machine's history
/// into a backup bundle. Entries match `BoardHealthEntry` in the shared IPC
/// contract; the array is bounded by the scraper registry. Absent store (open
/// failed at setup) → empty array, never an error: this is diagnostics.
#[tauri::command]
pub fn boards_health(app: AppHandle) -> Value {
    match app.try_state::<std::sync::Arc<crate::scraping::BoardHealthStore>>() {
        Some(store) => json!(store.all()),
        None => json!([]),
    }
}

/// Boards that support in-app login/connect (auth-capable). Add a board id here
/// when its login flow is wired; the scrapeable-board catalog is separate (registry-derived).
const LOGIN_BOARDS: &[&str] = &["linkedin"];

/// In-app login / connect status for auth-capable boards.
/// Returns each board's `connected` state via `board_login::get_status` — NOT the
/// scrapeable-board catalog, which is registry-derived (`boards::all()` / `boards_catalog`).
#[tauri::command]
pub fn boards_list(app: AppHandle) -> Value {
    let data_dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| std::path::PathBuf::from("."));
    let mut boards = Vec::new();
    for board_id in LOGIN_BOARDS {
        boards.push(json!({
            "id": board_id,
            "displayName": board_id.to_uppercase(),
            "connected": crate::scraping::board_login::get_status(&data_dir, board_id),
        }));
    }
    json!(boards)
}
