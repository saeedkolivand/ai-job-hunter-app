//! IPC surface over [`crate::achievement_facts::AchievementFactStore`]. SQLite
//! work runs on the blocking pool; the store validates every field, the
//! renderer is not a trust boundary.

use tauri::{AppHandle, Manager};

use crate::achievement_facts::{AchievementFact, AchievementFactStore};
use crate::error::{AppError, AppResult};
use crate::ipc_contracts::achievement_facts::AchievementFactSaveRequest;

async fn with_store<T: Send + 'static>(
    app: AppHandle,
    f: impl FnOnce(&AchievementFactStore) -> AppResult<T> + Send + 'static,
) -> AppResult<T> {
    tokio::task::spawn_blocking(move || {
        let store = app
            .try_state::<AchievementFactStore>()
            .ok_or_else(|| AppError::Storage("Achievement facts store is unavailable".into()))?;
        f(&store)
    })
    .await
    .unwrap_or_else(|_| {
        Err(AppError::message(
            "achievement facts task stopped unexpectedly",
        ))
    })
}

#[tauri::command]
pub async fn achievement_facts_list(app: AppHandle) -> AppResult<Vec<AchievementFact>> {
    with_store(app, |s| s.list()).await
}

#[tauri::command]
pub async fn achievement_facts_save(
    app: AppHandle,
    req: AchievementFactSaveRequest,
) -> AppResult<AchievementFact> {
    with_store(app, move |s| {
        s.save(req.id.as_deref(), &req.company, &req.title, &req.text)
    })
    .await
}

#[tauri::command]
pub async fn achievement_facts_remove(app: AppHandle, id: String) -> AppResult<()> {
    with_store(app, move |s| s.remove(&id)).await
}
