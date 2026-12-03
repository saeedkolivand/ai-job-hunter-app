//! `company_contacts_lookup`: on-demand contact lookup for one company website.
//! Request/response only (no events), bounded by [`OVERALL_TIMEOUT`].

mod ai_names;

use std::time::Duration;

use reqwest::Url;

use crate::company_contacts::lookup::{
    fold_names, lookup, registrable_domain_of, LookupResult, Place,
};
use crate::error::{AppError, AppResult};

const OVERALL_TIMEOUT: Duration = Duration::from_secs(60);
/// Kept clear of the backstop so the AI stage can never push past it.
const AI_MARGIN: Duration = Duration::from_secs(3);
const MAX_URL_LEN: usize = 2048;
const MAX_NAME_LEN: usize = 200;

/// Validate the renderer-supplied inputs; returns the trimmed website URL.
pub(crate) fn validate(website: &str, company_name: &str) -> AppResult<String> {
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
    app: tauri::AppHandle,
    website: String,
    company_name: String,
    country_code: Option<String>,
    postcode: Option<String>,
    city: Option<String>,
) -> AppResult<LookupResult> {
    let website = validate(&website, &company_name)?;
    let place = Place::parse(
        country_code.as_deref(),
        postcode.as_deref(),
        city.as_deref(),
    );
    let start = tokio::time::Instant::now();
    let mut result = tokio::time::timeout(
        OVERALL_TIMEOUT,
        lookup(&website, company_name.trim(), &place),
    )
    .await
    .map_err(|_| AppError::Timeout("Contact lookup took too long".into()))?;
    // One local-first AI attempt over the crawled text (cached per domain+company, 10 min).
    let ai_deadline = start + OVERALL_TIMEOUT - AI_MARGIN;
    if let Some(domain) = registrable_domain_of(&website) {
        let (names, warnings) = ai_names::extract_names(
            &app,
            &result.page_texts,
            &domain,
            company_name.trim(),
            ai_deadline,
        )
        .await;
        fold_names(&mut result, names, warnings);
    }
    Ok(result)
}

#[cfg(test)]
mod tests;
