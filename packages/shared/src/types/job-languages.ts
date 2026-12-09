/** One spoken language a posting asks for (#1682). `language` is ISO 639-1; `level` is a CEFR
 *  level (`C1`) or `native` / `business` / `fluent`, when stated. Hand-synced with Rust
 *  `language_req::LanguageRequirement`. */
export interface JobLanguageRequirement {
  language: string;
  level?: string;
  requirement: 'required' | 'nice_to_have';
}

/** Stored requirements and their source: the ingest-time phrase detector, replaced by the AI
 *  job analysis' answer once one exists. Hand-synced with Rust `language_req::JobLanguages`. */
export interface JobLanguages {
  source: 'detector' | 'ai';
  items: JobLanguageRequirement[];
}
