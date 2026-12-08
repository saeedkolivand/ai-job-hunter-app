//! Rendering primitives shared by the deterministic Projects normalization
//! (`pipeline::resume::projects`) and the section-splice utilities
//! (`stages::sections`).

use crate::pipeline::resume::project_seed::ProjectOut;
use crate::validate::content::lexicon::PROJECT_DESCRIPTION_MAX_WORDS;

/// The `·` the locked project signature separates with. A constant because it
/// is the format, not a preference.
const PROJECT_SEPARATOR: &str = " · ";

/// ONE project, at whichever tier of the ladder its SEEDED data supports.
///
/// `pub(crate)`: [`crate::pipeline::resume::projects::normalize_projects`]
/// renders the quality-depth Projects section through this SAME ladder, so
/// the two cannot silently diverge.
pub(crate) fn render_project(project: &ProjectOut) -> String {
    let name = project.name.trim();
    let links = project.links.join(PROJECT_SEPARATOR);
    // Tier 3: no stack and no description. A bullet, so the entry still OPENS
    // an entry for `project_entry_starts` (which reads a bullet or a bold run),
    // and a link line the reader can follow — the honest form for a project the
    // source says nothing else about.
    if project.stack.is_empty() && project.description.trim().is_empty() {
        return if links.is_empty() {
            format!("• {name}")
        } else {
            format!("• {name}{PROJECT_SEPARATOR}{links}")
        };
    }
    // Tiers 1 and 2 open with the bold name, which is what makes the title line
    // an entry start for both graders.
    let mut entry = if links.is_empty() {
        format!("**{name}**")
    } else {
        format!("**{name}**{PROJECT_SEPARATOR}{links}")
    };
    if !project.stack.is_empty() {
        entry.push('\n');
        entry.push_str(&project.stack.join(PROJECT_SEPARATOR));
    }
    let description = project.description.trim();
    if !description.is_empty() {
        entry.push('\n');
        entry.push_str(&one_line(description, PROJECT_DESCRIPTION_MAX_WORDS));
    }
    entry
}

fn balanced(text: &str) -> bool {
    let n = |c| text.matches(c).count();
    n('[') == n(']') && n('(') == n(')')
}

/// A project description as ONE short sentence: the first sentence, cut at a
/// word boundary to `max_words` with a trailing `…` when still longer. Words are
/// whitespace tokens, so a URL is never split, and a cut never lands inside an
/// open `[label](url)` link.
fn one_line(description: &str, max_words: usize) -> String {
    let mut words: Vec<&str> = Vec::new();
    for word in description.split_whitespace() {
        words.push(word);
        let ends = word.ends_with(['.', '!', '?']);
        if ends && balanced(&words.join(" ")) {
            break;
        }
    }
    if words.len() <= max_words {
        return words.join(" ");
    }
    words.truncate(max_words);
    while words.len() > 1 && !balanced(&words.join(" ")) {
        words.pop();
    }
    let cut = words.join(" ");
    format!("{}…", cut.trim_end_matches([',', ';', ':', '.']))
}

#[cfg(test)]
mod tests;
