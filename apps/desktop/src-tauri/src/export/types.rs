use serde::{Deserialize, Serialize};

/// Export format options
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ExportFormat {
    Docx,
    Pdf,
    Txt,
}

/// Template ID for styling.
/// Serde uses kebab-case so "swiss-minimal" etc. round-trip correctly.
/// Single-word IDs (classic, academic) are unaffected.
///
/// Unknown / removed IDs (e.g. "modern", "two-column", "refined-executive",
/// "bogus") are silently mapped to `Classic` via the custom `Deserialize` impl
/// below — a stale frontend id degrades gracefully rather than breaking export.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Default)]
#[serde(rename_all = "kebab-case")]
pub enum TemplateId {
    #[default]
    Classic,
    SwissMinimal,
    Academic,
    /// Premium two-column sidebar template — Atelier design (Phase 1b).
    Atelier,
    /// Phase 3a premium single-column: full-width tinted header band, airy body.
    Meridian,
    /// Phase 3a premium single-column: timeline spine for experience/projects.
    Throughline,
    /// Phase 3b-i: two-column photo template — circular photo top-left, name/title
    /// stacked right, accent keyline, sidebar for contact/skills/education.
    Portrait,
    /// Phase 3b-i: DACH DIN-style tabular CV — photo top-right, formal A4,
    /// left-label / right-value rows, restrained accent.
    Lebenslauf,
    /// PR3: Cadence — Claude-PDF-style ATS single-column (Inter, blue-grey accent,
    /// letter-spaced all-caps ruled headings, underlined links). Renders through
    /// the parametric `single_column.typ`.
    Cadence,
    /// PR3: Regent — executive serif ATS single-column (Source Serif 4, burgundy
    /// small-caps headings, rose rule, first-line-indent letter). Renders through
    /// the parametric `single_column.typ`.
    Regent,
    /// Cologne Navy — centred tracked-caps navy header, rule-underlined
    /// uppercase headings, blue company names, right-aligned italic dates.
    /// Bespoke `cologne_navy.typ`.
    CologneNavy,
    /// PR4: Aria — minimalist design two-column with an untinted RIGHT sidebar and
    /// a rectangular top-right photo (Manrope name, Inter body, slate accent,
    /// letter-spaced caps headings). Education reads in the main column. Renders
    /// through the bespoke `aria.typ`.
    Aria,
    /// PR4: Saffron — warm design two-column with a tinted LEFT sidebar and a
    /// circular ringed photo (Source Serif 4 small-caps headings, Inter body,
    /// terracotta accent). Certifications read in the main column. Renders through
    /// the bespoke `saffron.typ`.
    Saffron,
    /// Jake — after "Jake's Resume" (community LaTeX classic): ultra-minimal
    /// single column, centred name, thin ruled section headings, compact entry
    /// lines (title/subtitle left, right-aligned date). Renders through the
    /// parametric `single_column.typ`.
    Jake,
    /// Awesome — after Awesome-CV: thin accent-tinted header band (name +
    /// contact line), accent-bar section-title markers, single column body.
    /// Bespoke `awesome.typ`.
    Awesome,
    /// Deedy — after the modern single-column Deedy revision: bold name block
    /// with an accent-colored surname, generous section spacing, subtle grey
    /// meta-line under entries. Bespoke `deedy.typ`.
    Deedy,
}

impl<'de> serde::Deserialize<'de> for TemplateId {
    fn deserialize<D: serde::Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        let s = String::deserialize(d)?;
        Ok(match s.as_str() {
            "classic" => TemplateId::Classic,
            // "modern" was removed (deduped into the parametric single-column
            // family); a saved/stale "modern" id maps to Classic, not an error.
            "modern" => TemplateId::Classic,
            "swiss-minimal" => TemplateId::SwissMinimal,
            "academic" => TemplateId::Academic,
            "atelier" => TemplateId::Atelier,
            "meridian" => TemplateId::Meridian,
            "throughline" => TemplateId::Throughline,
            "portrait" => TemplateId::Portrait,
            "lebenslauf" => TemplateId::Lebenslauf,
            "cadence" => TemplateId::Cadence,
            "regent" => TemplateId::Regent,
            "cologne-navy" => TemplateId::CologneNavy,
            "aria" => TemplateId::Aria,
            "saffron" => TemplateId::Saffron,
            "jake" => TemplateId::Jake,
            "awesome" => TemplateId::Awesome,
            "deedy" => TemplateId::Deedy,
            // Any unknown / removed id (e.g. "two-column", "refined-executive",
            // "executive", "editorial-serif", "mono-technical", "bogus") falls
            // back to Classic so a stale frontend never breaks export.
            _ => {
                log::warn!("TemplateId: unknown id {:?}, falling back to Classic", s);
                TemplateId::Classic
            }
        })
    }
}

/// Cover-letter **layout** (canonical term — NOT "letter template").
///
/// A *layout* owns only the **arrangement/composition** of the letter. The
/// palette and fonts are NOT chosen here — they always inherit from the
/// selected résumé [`TemplateId`] via
/// `crate::export::typst_engine::letter::style_from_template`, so a letter keeps
/// matching its résumé family. Market conventions (date position, subject line)
/// still own the WHAT/WHERE semantics; where a convention and the layout's
/// arrangement conflict, the convention wins (e.g. DE DIN date-top-right).
///
/// Serde uses kebab-case, one id per variant — the list is not repeated here
/// because it went stale the moment a fourth layout landed. Unknown / removed
/// ids fall back to `Classic` via the custom `Deserialize` impl below —
/// mirroring [`TemplateId`] so a stale frontend id degrades gracefully rather
/// than breaking export.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Default)]
#[serde(rename_all = "kebab-case")]
pub enum LetterLayout {
    /// The original single `letter.typ` arrangement. Default, so a request that
    /// omits the field renders byte-identically to the pre-layout-picker output.
    #[default]
    Classic,
    /// Olivia-Wilson minimalist: large sans name + role top-left, right-aligned
    /// contact, horizontal rule, always-visible job-reference line, spaced
    /// signature. Source: `letter_refined.typ`.
    Refined,
    /// Belinda-Davidson: angled pale accent band across the top of page 1
    /// (decorative, behind text), serif small-caps name, stacked right contact,
    /// short rule footer. Source: `letter_banded.typ`.
    Banded,
    /// Centred letterhead (tracked-caps name over the contact line) with a
    /// navy-weight rule beneath, pairing with the Cologne Navy résumé's centred
    /// ruled header. Shared like every layout — it inherits whichever template's
    /// palette is active. Source: `letter_navy.typ`.
    Navy,
    /// Tinted full-height contact rail in a widened left margin, carrying the
    /// name / role / contact block; the correspondence body runs beside it.
    /// Styled to pair with the sidebar résumé families (Atelier, Aria, Saffron,
    /// Deedy) but, like every layout, offered to all of them.
    ///
    /// The rail is **decorative**: under `ats_mode` it disappears and the
    /// letterhead stacks above the body in one plain column. Source:
    /// `letter_sidebar.typ`.
    Sidebar,
    /// Accent initials device (a filled square carrying up to two letters)
    /// beside a name / role / contact lockup, over a full-width rule, body
    /// below. Styled to pair with the bold-header résumé families (Awesome,
    /// Jake, Throughline).
    ///
    /// The device is **decorative** — its initials duplicate the name that
    /// follows — so under `ats_mode` it is dropped and only the lockup remains.
    /// Source: `letter_monogram.typ`.
    Monogram,
}

/// The per-request knobs a cover-letter render needs that are neither the
/// letter text nor the résumé [`Template`](crate::export::templates::Template).
///
/// Named fields rather than four more positional parameters, for a reason that
/// had already bitten: `market` and `lang` are BOTH `&str`, adjacent, and the
/// two renderers took them in OPPOSITE orders — `render_letter_pdf(…, market,
/// lang, …)` against `generate_cover_letter_docx(…, lang, market, …)`. Swapping
/// them compiles silently and yields a letter with the wrong page size and the
/// wrong date convention. It also took every cover-letter entry point past
/// clippy's argument limit, which was being silenced with `#[allow]` in five
/// places.
#[derive(Debug, Clone, Copy)]
pub struct LetterRender<'a> {
    /// Resolved job-market id (`"us"`, `"de"`, …) — drives date position,
    /// subject-line convention and page size.
    pub market: &'a str,
    /// BCP-47 language tag, for font-stack selection and `#set text(lang:)`.
    pub lang: &'a str,
    /// Which arrangement to render.
    pub layout: LetterLayout,
    /// ATS mode — layouts drop their decorative, non-semantic elements.
    pub ats: bool,
}

impl<'de> serde::Deserialize<'de> for LetterLayout {
    fn deserialize<D: serde::Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        let s = String::deserialize(d)?;
        Ok(match s.as_str() {
            "classic" => LetterLayout::Classic,
            "refined" => LetterLayout::Refined,
            "banded" => LetterLayout::Banded,
            "navy" => LetterLayout::Navy,
            "sidebar" => LetterLayout::Sidebar,
            "monogram" => LetterLayout::Monogram,
            // Any unknown / removed id falls back to Classic so a stale frontend
            // never breaks cover-letter export.
            _ => {
                log::warn!("LetterLayout: unknown id {:?}, falling back to Classic", s);
                LetterLayout::Classic
            }
        })
    }
}

/// Document type
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum DocumentType {
    Resume,
    CoverLetter,
}

/// Font family selector — shared between template config and the Typst rendering engine.
/// Defined here (types) to keep `templates` dependency-light (no direct dep on the engine).
/// Also the wire vocabulary of [`ExportRequest::font_family`] (kebab-case ids).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum FontFamily {
    Calibri,
    Inter,
    #[serde(rename = "source-serif-4")]
    SourceSerif4,
    Manrope,
}

/// Metadata for generation
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GenerationMeta {
    pub candidate_name: Option<String>,
    pub job_title: Option<String>,
    pub company_name: Option<String>,
    pub target_language: Option<String>,
}

/// Export request from frontend
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportRequest {
    pub text: String,
    pub format: ExportFormat,
    pub document_type: DocumentType,
    pub template_id: TemplateId,
    pub meta: Option<GenerationMeta>,
    /// Linearize two-column layouts for ATS parsers.
    /// Defaults to false so existing frontends that omit it keep working.
    #[serde(default)]
    pub ats_mode: bool,
    /// Target market id (`us`, `uk`, `de`, …) resolved by
    /// [`crate::locale::LocaleProfile::get`]; drives the page size (US → Letter,
    /// the rest → A4). Optional so frontends that omit it keep the A4 default.
    #[serde(default)]
    pub locale: Option<String>,
    /// User contact profile — the single source of truth for the header contact
    /// line (name fields → `[Label](url)`), localized per language. When present
    /// it overrides whatever links the generated text carried, so a personal
    /// LinkedIn / Website can never be displaced by a company-link. Optional so
    /// older frontends keep the text-derived header.
    #[serde(default)]
    pub contact: Option<crate::contact_profile::ContactProfile>,
    /// Per-export **document accent** (ADR 0004): an optional 6-digit hex
    /// (`#RRGGBB` or bare `RRGGBB`) that recolors the chosen template's accent.
    /// Distinct from the app-UI accent — it never reads `ThemePrefs`. `None`
    /// (the default) leaves the template's built-in palette untouched; a
    /// malformed value is ignored. Validated by
    /// [`crate::export::typst_engine`]'s `normalise_accent` on the résumé-PDF
    /// path and by [`crate::export::templates::Template::with_accent_override`]
    /// on the letter / DOCX paths.
    #[serde(default)]
    pub accent: Option<String>,
    /// Per-export **font family** override: one of the bundled [`FontFamily`]
    /// ids, applied to name, headings and body of the résumé and inherited by
    /// the cover letter. `None` keeps the template's own fonts. DOCX keeps its
    /// existing font-mapping fallback. See `Template::with_font_override`.
    #[serde(default)]
    pub font_family: Option<FontFamily>,
    /// Per-export **body size** override in pt, clamped to
    /// `Template::BODY_PT_MIN..=BODY_PT_MAX`; name and section sizes scale by
    /// the same ratio. `None` (or non-finite) keeps the template size.
    /// See `Template::with_size_override`.
    #[serde(default)]
    pub body_pt: Option<f32>,
    /// Cover-letter **layout** — the arrangement/composition of the letter,
    /// independent of the résumé [`TemplateId`] (which still supplies the
    /// palette + fonts via `style_from_template`). `Classic` (the default) is
    /// the original single-`letter.typ` arrangement, so a request that omits the
    /// field keeps the pre-layout-picker output. Ignored for résumé exports.
    ///
    /// Wire name is `letterLayoutId` (the shared TS contract field) rather than
    /// the camelCase default so the frontend picker's value binds correctly.
    #[serde(default, rename = "letterLayoutId")]
    pub letter_layout: LetterLayout,
}

impl ExportRequest {
    /// Resolve the candidate's name, one rung at a time:
    /// `meta.candidate_name` (trimmed, non-blank) first, then `contact.full_name`
    /// (trimmed, non-blank), else `None`. Both rungs are filtered non-blank because
    /// `meta.candidate_name: Some("")` is a shape callers actually send (TailorFlow),
    /// and without the filter it would win as an empty string — an `Option::Some("")`,
    /// not `None` — and never fall through to the profile rung below.
    ///
    /// Shared by `validate_and_normalize` (which signs off the completed letter
    /// text) and `generate_filename` (which names the downloaded file) so the two
    /// never drift on which rung wins.
    pub(crate) fn candidate_name(&self) -> Option<&str> {
        self.meta
            .as_ref()
            .and_then(|m| m.candidate_name.as_deref())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .or_else(|| {
                self.contact
                    .as_ref()
                    .and_then(|c| c.full_name.as_deref())
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
            })
    }

    /// Page geometry for this request's locale (international A4 by default).
    pub fn page_geometry(&self) -> crate::locale::PageGeometry {
        crate::locale::LocaleProfile::get(self.locale.as_deref().unwrap_or("en")).page_geometry()
    }

    /// Language the document is written in (drives the localized header location).
    /// Falls back to the request locale, then `en`. The locale is a *market* id
    /// (see `resolveMarket` in `packages/prompts/src/locale/market.ts`), not a
    /// language: country-coded markets map to their language (`uk` is English,
    /// not Ukrainian), and anything that is not a 2/3-letter code (`intl`)
    /// resolves to `en` instead of failing Typst's `lang` (#1552).
    pub fn target_lang(&self) -> String {
        let explicit = self
            .meta
            .as_ref()
            .and_then(|m| m.target_language.as_deref())
            .filter(|s| !s.is_empty());
        let raw = explicit.or(self.locale.as_deref()).unwrap_or("en");
        let token = raw
            .split(['-', '_'])
            .next()
            .unwrap_or("")
            .to_ascii_lowercase();
        if explicit.is_none() {
            let lang = match token.as_str() {
                "us" | "uk" | "intl" => "en",
                "at" | "ch" => "de",
                "br" => "pt",
                "cn" => "zh",
                "jp" => "ja",
                "kr" => "ko",
                _ => "",
            };
            if !lang.is_empty() {
                return lang.to_string();
            }
        }
        if (2..=3).contains(&token.len()) && token.bytes().all(|b| b.is_ascii_alphabetic()) {
            token
        } else {
            "en".to_string()
        }
    }
}

/// Export result (binary data)
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportResult {
    pub data: Vec<u8>,
    pub mime_type: String,
    pub filename: String,
    /// Pre-export validation report (PDF/DOCX). `None` for TXT, which has no
    /// layout to validate. Optional on the wire so older frontends keep working.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub report: Option<crate::validate::ExportReport>,
    /// Strict "what an ATS sees" reading of the exported résumé (PDF/DOCX). Advisory:
    /// never affects whether the export succeeds. `None` for TXT and cover letters.
    /// Optional on the wire so older frontends keep working.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub ats_view: Option<crate::validate::AtsView>,
}

/// Live-preview result: per-page rendered images (no file bytes, no filename).
///
/// Returned by `documents_render_preview_images`. `pages` is one rendered page
/// per element; `mime_type` is always `image/svg+xml` for the SVG render path.
/// The renderer shows each page via `<img>` (CSP `img-src 'self' data: blob:`),
/// avoiding the `frame-src blob:` dependency the PDF→iframe preview needed.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PreviewResult {
    /// One rendered page per element (SVG document strings, in page order).
    pub pages: Vec<String>,
    /// MIME type of every page string (`image/svg+xml`).
    pub mime_type: String,
}

/// Line kind in parsed document
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum LineKind {
    Name,
    Contact,
    SectionHeader,
    JobEntry,
    JobTitle,
    Bullet,
    Text,
    Blank,
}

/// Text segment with optional bold formatting
#[derive(Debug, Clone)]
pub struct TextSegment {
    pub text: String,
    pub bold: bool,
}

/// Parsed line with metadata
#[derive(Debug, Clone)]
pub struct ParsedLine {
    pub kind: LineKind,
    pub raw: String,
    pub text: String,
    pub segments: Vec<TextSegment>,
    pub right_text: Option<String>, // For job entries (date)
}

/// Parsed document structure
#[derive(Debug, Clone)]
pub struct ParsedDocument {
    pub lines: Vec<ParsedLine>,
    pub has_name: bool,
    pub has_contact: bool,
    pub section_count: usize,
}

#[cfg(test)]
mod tests;
