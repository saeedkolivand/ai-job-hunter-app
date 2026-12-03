//! IPC surface over [`crate::company_contacts::CompanyContactStore`]: the
//! contacts a user saved for companies found by the nearby-companies search.
//! Async commands that run the SQLite work on the blocking pool, off both the
//! UI thread and the async runtime; the store validates and clamps every field,
//! the renderer is not a trust boundary.

use tauri::{AppHandle, Manager};

use crate::company_contacts::{Company, CompanyContactStore, SavedCompany, SavedContact};
use crate::error::{AppError, AppResult};

pub(crate) async fn with_store<T: Send + 'static>(
    app: AppHandle,
    f: impl FnOnce(&CompanyContactStore) -> AppResult<T> + Send + 'static,
) -> AppResult<T> {
    tokio::task::spawn_blocking(move || {
        let store = app.try_state::<CompanyContactStore>().ok_or_else(|| {
            AppError::Storage("Company contacts store is unavailable".to_string())
        })?;
        f(&store)
    })
    .await
    .unwrap_or_else(|_| {
        Err(AppError::message(
            "company contacts task stopped unexpectedly",
        ))
    })
}

/// Save a contact under its company, creating the company on first use.
#[tauri::command]
pub async fn company_contacts_save(
    app: AppHandle,
    company: Company,
    contact: SavedContact,
) -> AppResult<SavedContact> {
    with_store(app, move |s| s.save(&company, &contact)).await
}

#[tauri::command]
pub async fn company_contacts_list(app: AppHandle) -> AppResult<Vec<SavedCompany>> {
    with_store(app, CompanyContactStore::list).await
}

#[tauri::command]
pub async fn company_contacts_delete_contact(app: AppHandle, id: i64) -> AppResult<()> {
    with_store(app, move |s| s.delete_contact(id)).await
}

/// Delete a company and, by cascade, all its contacts.
#[tauri::command]
pub async fn company_contacts_delete_company(app: AppHandle, id: i64) -> AppResult<()> {
    with_store(app, move |s| s.delete_company(id)).await
}

#[tauri::command]
pub async fn company_contacts_update_notes(
    app: AppHandle,
    contact_id: i64,
    notes: String,
) -> AppResult<()> {
    with_store(app, move |s| s.update_notes(contact_id, &notes)).await
}

/// The saved company for `name` + a confirmed `website`, created without a
/// contact when none matches by name or domain; returns its id (the same id on
/// a repeat call).
#[tauri::command]
pub async fn company_contacts_create_company(
    app: AppHandle,
    name: String,
    website: String,
) -> AppResult<i64> {
    with_store(app, move |s| s.create_company(&name, &website)).await
}
