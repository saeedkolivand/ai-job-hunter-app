//! IPC surface over [`crate::company_contacts::CompanyContactStore`]: the
//! contacts a user saved for companies found by the nearby-companies search.
//! Plain synchronous commands (Tauri runs them off the async runtime); the
//! store validates and clamps every field, the renderer is not a trust boundary.

use tauri::{AppHandle, Manager};

use crate::company_contacts::{Company, CompanyContactStore, SavedCompany, SavedContact};
use crate::error::{AppError, AppResult};

fn with_store<T>(
    app: &AppHandle,
    f: impl FnOnce(&CompanyContactStore) -> AppResult<T>,
) -> AppResult<T> {
    let store = app
        .try_state::<CompanyContactStore>()
        .ok_or_else(|| AppError::Storage("Company contacts store is unavailable".to_string()))?;
    f(&store)
}

/// Save a contact under its company, creating the company on first use.
#[tauri::command]
pub fn company_contacts_save(
    app: AppHandle,
    company: Company,
    contact: SavedContact,
) -> AppResult<SavedContact> {
    with_store(&app, |s| s.save(&company, &contact))
}

#[tauri::command]
pub fn company_contacts_list(app: AppHandle) -> AppResult<Vec<SavedCompany>> {
    with_store(&app, CompanyContactStore::list)
}

#[tauri::command]
pub fn company_contacts_delete_contact(app: AppHandle, id: i64) -> AppResult<()> {
    with_store(&app, |s| s.delete_contact(id))
}

/// Delete a company and, by cascade, all its contacts.
#[tauri::command]
pub fn company_contacts_delete_company(app: AppHandle, id: i64) -> AppResult<()> {
    with_store(&app, |s| s.delete_company(id))
}

#[tauri::command]
pub fn company_contacts_update_notes(
    app: AppHandle,
    contact_id: i64,
    notes: String,
) -> AppResult<()> {
    with_store(&app, |s| s.update_notes(contact_id, &notes))
}
