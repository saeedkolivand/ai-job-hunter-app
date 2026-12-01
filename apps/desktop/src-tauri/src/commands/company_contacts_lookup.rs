//! `company_contacts_lookup`: on-demand contact lookup for one company website.
//! Request/response only (no events), bounded by [`OVERALL_TIMEOUT`].

use std::time::Duration;

use reqwest::Url;

use crate::company_contacts::lookup::{lookup, LookupResult};
use crate::error::{AppError, AppResult};

const OVERALL_TIMEOUT: Duration = Duration::from_secs(60);
const MAX_URL_LEN: usize = 2048;
const MAX_NAME_LEN: usize = 200;

/// Validate the renderer-supplied inputs; returns the trimmed website URL.
fn validate(website: &str, company_name: &str) -> AppResult<String> {
    let website = website.trim();
    if website.is_empty() || website.len() > MAX_URL_LEN {
        return Err(AppError::Validation(
            "Website URL is empty or too long".into(),
        ));
    }
    if company_name.chars().count() > MAX_NAME_LEN {
        return Err(AppError::Validation("Company name is too long".into()));
    }
    let url =
        Url::parse(website).map_err(|_| AppError::Validation("Invalid website URL".into()))?;
    if !matches!(url.scheme(), "http" | "https") || url.host_str().is_none() {
        return Err(AppError::Validation(
            "Website must be an http(s) URL".into(),
        ));
    }
    Ok(website.to_string())
}

#[tauri::command]
pub async fn company_contacts_lookup(
    website: String,
    company_name: String,
) -> AppResult<LookupResult> {
    let website = validate(&website, &company_name)?;
    tokio::time::timeout(OVERALL_TIMEOUT, lookup(&website, company_name.trim()))
        .await
        .map_err(|_| AppError::Timeout("Contact lookup took too long".into()))
}

#[cfg(test)]
mod tests;
