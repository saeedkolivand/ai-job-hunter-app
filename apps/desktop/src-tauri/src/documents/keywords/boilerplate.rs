//! Dropping the legal / company / process boilerplate of a job ad before keyword extraction
//! (issue #1650), the sibling of [`super::benefits`] (#1554): equal-opportunity and diversity
//! statements, privacy and data-protection notices, the "about us" blurb and the "how to apply"
//! section describe the employer and the process, never what the candidate must bring — yet
//! every word of them ("accommodations", "accordance", "affirmative", "adverse") used to count as
//! a job keyword. English and German.
//!
//! Two passes, both conservative on purpose (a stripped real requirement inflates the score and
//! hides a gap; a surviving boilerplate word only dilutes it):
//!
//! 1. **Sections** — from a boilerplate heading to the next heading of any kind (a known section
//!    heading, a markdown/bold heading, a short `Label:` line, or a short unpunctuated title line
//!    after a blank line).
//! 2. **Sentences** — inside ANY paragraph, a sentence holding a multi-word boilerplate phrase is
//!    dropped (call-to-action phrases ("apply now") are deliberately NOT among them: they share a
//!    sentence with real requirements too often; the *section* pass handles "how to apply"). Matching runs on the paragraph with its line wraps joined, because a hard-wrapped
//!    ad splits "equal opportunity employer" across two lines; single words are never phrases.

use super::benefits::{
    heading_text, is_markdown_heading, is_short_label, md_level, OTHER_HEADINGS,
};

/// Headings (lowercase, no trailing colon) that open a boilerplate section.
const SECTION_HEADINGS: &[&str] = &[
    "equal opportunity",
    "equal opportunity employer",
    "equal employment opportunity",
    "eeo",
    "eeo statement",
    "eeo policy",
    "diversity & inclusion",
    "diversity and inclusion",
    "diversity, equity & inclusion",
    "diversity, equity, and inclusion",
    "our commitment to diversity",
    "privacy notice",
    "privacy policy",
    "privacy statement",
    "applicant privacy notice",
    "candidate privacy notice",
    "data protection",
    "data privacy",
    "legal notice",
    "about us",
    "about the company",
    "company overview",
    "who we are",
    "our company",
    "our story",
    "application process",
    "our hiring process",
    "hiring process",
    "next steps",
    "chancengleichheit",
    "gleichstellung",
    "diversität",
    "vielfalt und inklusion",
    "datenschutz",
    "datenschutzhinweis",
    "datenschutzhinweise",
    "datenschutzerklärung",
    "über uns",
    "über das unternehmen",
    "unser unternehmen",
    "wer wir sind",
    "bewerbungsprozess",
    "bewerbungsablauf",
    "unser bewerbungsprozess",
    "so geht es weiter",
    "so geht's weiter",
    "so bewirbst du dich",
    "so bewerben sie sich",
    "kontakt",
    "ansprechpartner",
];

/// Multi-word phrases (lowercase; `'` for any apostrophe) that mark a sentence as boilerplate.
const SENTENCE_PHRASES: &[&str] = &[
    "equal opportunity",
    "equal employment opportunity",
    "affirmative action",
    "without regard to",
    "regardless of race",
    "race, color",
    "sexual orientation",
    "gender identity",
    "protected veteran",
    "veteran status",
    "protected by law",
    "qualified applicants",
    "reasonable accommodation",
    "individuals with disabilities",
    "applicants with disabilities",
    "does not discriminate",
    "do not discriminate",
    "discriminate on the basis",
    "committed to diversity",
    "celebrate diversity",
    "in accordance with applicable",
    "pursuant to",
    "e-verify",
    "pay transparency",
    "privacy notice",
    "privacy policy",
    "privacy statement",
    "your personal data",
    "by applying, you",
    "by applying you",
    "you consent to",
    "authorized to work",
    "authorised to work",
    "right to work in",
    "is a leading provider",
    "is a global leader",
    "is a leading global",
    "headquartered in",
    "our mission is",
    "chancengleichheit",
    "gleichbehandlung",
    "unabhängig von geschlecht",
    "schwerbehinderte menschen",
    "menschen mit behinderung",
    "keine diskriminierung",
    "datenschutzerklärung",
    "datenschutzhinweis",
    "ihre daten werden",
    "ihre bewerbungsunterlagen",
    "freuen uns auf ihre bewerbung",
    "freuen uns auf deine bewerbung",
    "gegründet im jahr",
    "ist ein führender",
    "ist ein weltweit führender",
];

/// A line that opens a bullet or a heading starts a block of its own.
fn is_block_start(line: &str) -> bool {
    let t = line.trim_start();
    is_markdown_heading(line) || t.starts_with(['-', '*', '•', '–', '·', '+'])
}

/// A short, unpunctuated, capitalised line after a blank line reads as a plain-text heading
/// ("Your impact"), the one kind of section break a flattened ad has no marker for.
fn is_plain_heading(line: &str, after_blank: bool) -> bool {
    let t = line.trim();
    after_blank
        && !is_block_start(line)
        && t.split_whitespace().count() <= 6
        && !t.ends_with(['.', ',', ';', '!', '?'])
        && t.chars().next().is_some_and(char::is_uppercase)
}

/// Pass 1: remove every boilerplate section.
fn strip_sections(text: &str) -> String {
    let mut skipping: Option<usize> = None; // the md level that opened it (0 = plain/bold)
    let mut after_blank = true;
    let mut kept: Vec<&str> = Vec::new();
    for line in text.lines() {
        let h = heading_text(line);
        if SECTION_HEADINGS.contains(&h.as_str()) {
            skipping = Some(line.trim().chars().take_while(|&c| c == '#').count());
        } else if let Some(open) = skipping {
            let ends = OTHER_HEADINGS.contains(&h.as_str())
                || (is_markdown_heading(line) && (open == 0 || md_level(line) <= open))
                || is_short_label(line)
                || is_plain_heading(line, after_blank);
            if ends {
                skipping = None;
            }
        }
        after_blank = line.trim().is_empty();
        if skipping.is_none() {
            kept.push(line);
        }
    }
    kept.join("\n")
}

/// Split a paragraph into sentences (a `.`/`!`/`?` followed by whitespace or the end).
fn sentences(paragraph: &str) -> Vec<&str> {
    let mut out = Vec::new();
    let mut start = 0;
    let mut prev_terminal = false;
    for (i, c) in paragraph.char_indices() {
        if prev_terminal && c.is_whitespace() {
            out.push(&paragraph[start..i]);
            start = i;
        }
        prev_terminal = matches!(c, '.' | '!' | '?');
    }
    out.push(&paragraph[start..]);
    out
}

fn is_boilerplate_sentence(sentence: &str) -> bool {
    let lower = sentence.to_lowercase().replace(['’', '‘', '`'], "'");
    SENTENCE_PHRASES.iter().any(|p| lower.contains(p))
}

/// Emit one paragraph: untouched unless a sentence of it is boilerplate, in which case the
/// paragraph is re-emitted as ONE line of its surviving sentences (its wraps were joined to match).
fn flush_paragraph(para: &mut Vec<&str>, out: &mut Vec<String>) {
    if para.is_empty() {
        return;
    }
    let joined = para
        .iter()
        .flat_map(|l| l.split_whitespace())
        .collect::<Vec<_>>()
        .join(" ");
    if sentences(&joined)
        .iter()
        .any(|s| is_boilerplate_sentence(s))
    {
        let kept: String = sentences(&joined)
            .into_iter()
            .filter(|s| !is_boilerplate_sentence(s))
            .collect();
        if !kept.trim().is_empty() {
            out.push(kept.trim().to_string());
        }
    } else {
        out.extend(para.iter().map(|l| l.to_string()));
    }
    para.clear();
}

/// Pass 2: remove every boilerplate sentence.
fn strip_sentences(text: &str) -> String {
    let mut out: Vec<String> = Vec::new();
    let mut para: Vec<&str> = Vec::new();
    for line in text.lines() {
        if line.trim().is_empty() || is_markdown_heading(line) {
            flush_paragraph(&mut para, &mut out);
            out.push(line.to_string());
            continue;
        }
        if is_block_start(line) {
            flush_paragraph(&mut para, &mut out);
        }
        para.push(line);
    }
    flush_paragraph(&mut para, &mut out);
    out.join("\n")
}

/// Remove the boilerplate sections and sentences of a raw job-ad description. Run after
/// [`super::benefits::strip_benefit_sections`] and before [`super::markdown_to_plain`].
pub(super) fn strip_boilerplate(text: &str) -> String {
    strip_sentences(&strip_sections(text))
}
