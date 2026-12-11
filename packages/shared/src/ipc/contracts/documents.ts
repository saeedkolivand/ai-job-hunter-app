import type { DocumentImportRequest } from '../../schemas/index.js';
import type { DocumentRecord } from '../../types/index.js';
import type { ContactProfile } from './contactProfile.js';
import type { AtsView } from './export.js';

/**
 * Bundled résumé font families — MUST match the Rust `FontFamily` enum
 * (export/types.rs, kebab-case serde). A closed set: every face ships with the app.
 */
export type ExportFontFamily = 'calibri' | 'inter' | 'source-serif-4' | 'manrope';

export type TemplateId =
  | 'classic'
  | 'swiss-minimal'
  | 'academic'
  | 'atelier'
  | 'meridian'
  | 'throughline'
  | 'portrait'
  | 'lebenslauf'
  | 'cadence'
  | 'regent'
  | 'cologne-navy'
  | 'aria'
  | 'saffron'
  | 'jake'
  | 'awesome'
  | 'deedy';

/**
 * Cover-letter **layout** (arrangement only) — MUST match the Rust `LetterLayout`
 * enum (export/types.rs, kebab-case serde). A layout owns the letter's
 * composition; the palette and fonts always inherit from the chosen résumé
 * {@link TemplateId}. `classic` (the default) is the original single-`letter.typ`
 * arrangement, so an omitted value renders the pre-layout-picker output. Ignored
 * for résumé exports.
 */
export type LetterLayoutId = 'classic' | 'refined' | 'banded' | 'navy' | 'sidebar' | 'monogram';

/**
 * Plain-English display name per {@link TemplateId} — the single source of
 * truth for any caller that cannot run the renderer's i18n (e.g. the paired
 * browser extension's Documents tab template picker). Mirrors the renderer
 * registry's `TEMPLATES[id].name` (`apps/desktop/src/renderer/lib/generate/
 * templates/templates.ts`) — a parity test there pins the two together.
 */
export const TEMPLATE_LABELS: Record<TemplateId, string> = {
  classic: 'ATS Classic',
  'swiss-minimal': 'Swiss Minimal',
  academic: 'Academic',
  atelier: 'Atelier',
  meridian: 'Meridian',
  throughline: 'Throughline',
  portrait: 'Portrait',
  lebenslauf: 'Lebenslauf (DACH)',
  cadence: 'Cadence',
  regent: 'Regent',
  'cologne-navy': 'Cologne Navy',
  aria: 'Aria',
  saffron: 'Saffron',
  jake: 'Jake',
  awesome: 'Awesome',
  deedy: 'Deedy',
};

/**
 * Plain-English display name per {@link LetterLayoutId} — same rationale as
 * {@link TEMPLATE_LABELS}; matches the renderer's `aiGenerate.letterLayout*`
 * English translation strings (`packages/translations/src/locales/en/
 * translation.json`), which stay the localization source of truth for the
 * in-app picker.
 */
export const LETTER_LAYOUT_LABELS: Record<LetterLayoutId, string> = {
  classic: 'Classic',
  refined: 'Refined',
  banded: 'Banded',
  navy: 'Navy',
  sidebar: 'Sidebar',
  monogram: 'Monogram',
};

interface ExportMeta {
  candidateName?: string;
  jobTitle?: string;
  companyName?: string;
  targetLanguage?: string;
}

export interface BaseExportRequest {
  text: string;
  format: 'docx' | 'pdf' | 'txt';
  documentType: 'resume' | 'cover-letter';
  templateId: TemplateId;
  meta?: ExportMeta;
  /**
   * ATS-safe rendering for **this** document — one flag, read per request, so a
   * résumé and a cover letter exported from the same session can carry different
   * values (each export request holds exactly one document).
   *
   * - Résumé: design-tier templates collapse to a single column and drop the
   *   photo. A documented **no-op** for ATS-tier templates (`single_column.typ`:
   *   "data.opts.ats — ATS flag (no-op for single column)").
   * - Cover letter: reaches the letter renderer as `data.opts.ats`; a decorated
   *   layout drops its decoration — Banded's band, Sidebar's contact rail,
   *   Monogram's initials tile (whose two characters otherwise land in the text
   *   layer in front of the candidate's name). `classic` / `refined` / `navy`
   *   have no decoration to drop, so the flag does nothing for them.
   *
   * The renderer surfaces the toggle wherever the flag can still act on the
   * document on screen (see `shouldClearAtsMode` / `isDecoratedLetterLayout`).
   */
  atsMode?: boolean;
  /** Target market id (`us`, `de`, …); drives the page size (US → Letter, else A4). */
  locale?: string;
  /**
   * Header contact source of truth — named fields rendered as clickable links,
   * localized per language. When present it overrides whatever links the
   * generated text carried, so a company link can't displace a personal profile.
   */
  contact?: ContactProfile;
  /**
   * Per-export **document accent** (ADR 0004): an optional 6-digit hex
   * (`#RRGGBB` or bare `RRGGBB`) recoloring the chosen template's accent.
   * Distinct from the app-UI accent — the backend never reads theme prefs.
   * Omitted (the default) leaves the template palette untouched; a malformed
   * value is ignored by the backend.
   */
  accent?: string;
  /**
   * Per-export **font family** override ({@link ExportFontFamily}) applied to the
   * résumé's name, headings and body; the cover letter inherits it. Omitted keeps
   * the template's own fonts. DOCX falls back to its existing font mapping.
   */
  fontFamily?: ExportFontFamily;
  /**
   * Per-export **body size** override in pt. The backend clamps it to 9–12 and
   * scales the name and section sizes by the same ratio; the cover letter
   * inherits it. Omitted (or non-finite) keeps the template size.
   */
  bodyPt?: number;
  /**
   * Cover-letter **layout** — the arrangement of the letter, independent of the
   * résumé {@link TemplateId} (which still supplies the palette + fonts). Wire
   * name is `letterLayoutId` (matches the Rust `#[serde(rename = "letterLayoutId")]`).
   * Omitted (the default) → the backend renders `classic`. Ignored for résumé
   * exports.
   */
  letterLayoutId?: LetterLayoutId;
}

export type ExportIssueSeverity = 'critical' | 'warning';

/** A single problem found while re-reading an exported document. */
export interface ExportIssue {
  severity: ExportIssueSeverity;
  /** Stable machine code (e.g. `section_order`, `missing_section`). */
  code: string;
  /** Plain-language explanation for the user. */
  message: string;
}

/**
 * Pre-export validation report. Present for PDF/DOCX, absent for TXT. The
 * backend auto-fixes a two-column layout that doesn't survive extraction and
 * blocks the export only when a critical issue survives, so `ok` is `false`
 * only on a hard failure the user must address.
 */
export interface ExportReport {
  ok: boolean;
  /** Whether the returned bytes were rendered in ATS (single-column) mode. */
  atsMode: boolean;
  issues: ExportIssue[];
  /** Human-readable description of each auto-fix that was applied. */
  fixed: string[];
}

export interface CoverLetterExportRequest {
  templateId: TemplateId;
  /** Recipient first/last name — used for salutation. */
  recipientName?: string;
  /** Honorific: "Dr.", "Prof.", "Ms.", etc. — prepended to salutation. */
  recipientTitle?: string;
  recipientCompany?: string;
  /** Multi-line OK — rendered as recipient block. */
  recipientAddress?: string;
  /** Overrides the template's default closing phrase. */
  closingPhrase?: string;
  /** User's professional title — shown in NameAndTitle / ScriptStyle signatures. */
  signatureTitle?: string;
  /** Overrides the app locale for salutation and closing phrase resolution. */
  locale?: 'en' | 'de';
}

export type ConfidenceLevel = 'high' | 'medium' | 'low';

/** Byte span `[start, end)` into the extracted source text. */
export interface SourceSpan {
  start: number;
  end: number;
}

/** One structured-extraction field: value, confidence, and where it was found. */
export interface ResumeField<T> {
  value: T;
  confidence: ConfidenceLevel;
  sourceSpan?: SourceSpan;
}

/** A detected section in the review inventory. */
export interface SectionSummary {
  heading: string;
  /** Canonical kind: `experience`, `skills`, `custom`, … */
  kind: string;
  confidence: ConfidenceLevel;
}

/**
 * Typed view of an imported resume with per-field confidence. Returned by
 * `import` so the renderer can surface low-confidence / missing fields for
 * review before generation. `reviewRequired` flags (never blocks).
 */
export interface StructuredResume {
  name: ResumeField<string>;
  email?: ResumeField<string>;
  phone?: ResumeField<string>;
  location?: ResumeField<string>;
  links: ResumeField<string>[];
  sections: SectionSummary[];
  /** Whole-document confidence (the fast gate). */
  overall: ConfidenceLevel;
  reviewRequired: boolean;
  warnings: string[];
}

/**
 * A single identity field where the imported résumé's contact value conflicts
 * with the saved contact profile (both non-empty, normalized values differ).
 * The import never blocks on these — it still silently fills empty fields — but
 * they are returned so the renderer can let the user resolve each one per-field.
 * `field` is a stable key: `email`, `phone`, `fullName`, `linkedin`, `github`,
 * `website`, or `location`. `current`/`suggested` are the original (un-normalized)
 * values for faithful display.
 */
export interface ContactFieldConflict {
  field: string;
  current: string;
  suggested: string;
}

/** Signals the recommender reads — a subset of the generation metadata. */
export interface TemplateRecommendSignals {
  jobTitle?: string;
  /** `junior | mid | senior | lead | executive` */
  candidateSeniority?: string;
  topRequirements?: string[];
  resumeLanguage?: string;
  jobAdLanguage?: string;
  /** Job ad's target country/market (`us`, `de`, `gb`, …); wins over language. */
  targetCountry?: string;
}

/** A template + locale suggestion with a printed reason. Always overridable. */
export interface TemplateRecommendation {
  templateId: TemplateId;
  /** Market id (`us`, `dach`, `en`, …). */
  locale: string;
  atsSuggested: boolean;
  rationale: string;
}

export interface DocumentsContract {
  list(): Promise<DocumentRecord[]>;

  /**
   * Fetch the stored extracted text for one document by id. Returns the empty
   * string when the document is missing or has no text (never rejects), so a
   * caller can safely seed a generator without a missing-doc guard.
   */
  getText(id: string): Promise<string>;

  import(req: DocumentImportRequest): Promise<{
    id: string;
    success: boolean;
    review?: StructuredResume;
    contactConflicts?: ContactFieldConflict[];
    suggestedContact?: ContactProfile;
  }>;

  /** Suggest a template + locale from the generation metadata signals. */
  recommendTemplate(req: TemplateRecommendSignals): Promise<TemplateRecommendation>;

  /** Permanently delete this document (résumé/cover-letter/etc.) from the store — no undo. */
  remove(id: string): Promise<void>;

  /** Make this document the default résumé (the single fallback when nothing else is chosen). */
  setDefault(id: string): Promise<void>;

  /**
   * Mark or unmark a document as a base résumé (one per role). Unmarking drops
   * that résumé's sticky per-job picks. Rejects for an unknown id.
   */
  setBase(id: string, isBase: boolean): Promise<void>;

  /**
   * Rename a document — the title names the role. The title is trimmed; blank or
   * over 512 characters rejects, as does an unknown id.
   */
  setTitle(id: string, title: string): Promise<void>;

  exportDocument(req: BaseExportRequest): Promise<{
    data: number[];
    mimeType: string;
    filename: string;
    report?: ExportReport;
    /** Strict "what an ATS sees" reading of the exported résumé (PDF/DOCX); absent for TXT and cover letters. Advisory. */
    atsView?: AtsView;
  }>;

  /**
   * Render, ask the user where to save, and write the file; resolves to the saved path.
   * `generationId` (optional) is the id of the `ai_generations` record whose export this
   * is: once a PDF/DOCX is saved, that record remembers the template used, which feeds the
   * template grouping of `insights.outcomes`. Recording is best-effort bookkeeping: a plain
   * text (TXT) export never records and leaves any existing template unchanged, and an
   * unknown or deleted id records nothing. A successful save does not guarantee the
   * template was recorded. Omit it for an export that belongs to no generation.
   */
  exportAndSave(req: BaseExportRequest, generationId?: string): Promise<string>;

  /**
   * Render the same document to per-page images for the live preview, shown via
   * `<img>` (CSP `img-src 'self' data: blob:`) instead of the PDF→iframe path.
   * Takes the same request fields as {@link exportDocument} (`format` is ignored
   * — the preview always emits SVG) and renders the identical model + Typst
   * world, so preview fidelity matches export. `pages` is one SVG document string
   * per page; `mimeType` is always `image/svg+xml`. Called imperatively (no React
   * Query key) — the preview is requested on demand, like an export.
   */
  renderPreviewImages(req: BaseExportRequest): Promise<{ pages: string[]; mimeType: string }>;
}

export const DOCUMENTS_CHANNELS = {
  list: 'documents:list',
  getText: 'documents:get_text',
  import: 'documents:import',
  recommendTemplate: 'documents:recommend_template',
  remove: 'documents:remove',
  setBase: 'documents:set_base',
  setTitle: 'documents:set_title',
  exportDocument: 'documents:export_document',
  exportAndSave: 'documents:export_and_save',
  renderPreviewImages: 'documents:render_preview_images',
} as const;
