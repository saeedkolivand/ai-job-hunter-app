//! Requirement, negation and level cue words for [`super::super::detect`].

use super::levels::is_level_word;
use super::names::is_language_noun;

pub(in crate::language_req) fn is_negation(t: &str) -> bool {
    const NEG: &[&str] = &[
        "no",
        "not",
        "without",
        "never",
        "kein",
        "keine",
        "keinen",
        "keiner",
        "keinem",
        "nicht",
        "ohne",
        "niet",
        "geen",
        "zonder",
        "sans",
        "pas",
        "aucun",
        "sin",
        "isnt",
        "dont",
        "doesnt",
        "wont",
        "cant",
        "arent",
        "neednt",
        "neither",
        "nor",
        "non",
        "unnecessary",
        "irrelevant",
        "entfällt",
        "entfaellt",
        "overbodig",
    ];
    NEG.contains(&t)
}

/// "English is our working language" and kin: a statement about the company, not a requirement.
pub(in crate::language_req) fn is_working_language_cue(prev: &str, t: &str) -> bool {
    const SINGLE: &[&str] = &[
        "arbeitssprache",
        "unternehmenssprache",
        "konzernsprache",
        "firmensprache",
        "voertaal",
        "bedrijfstaal",
        "werktaal",
        "arbeitssprachen",
    ];
    SINGLE.contains(&t)
        || (matches!(prev, "working" | "corporate" | "company" | "office") && t == "language")
}

pub(in crate::language_req) fn is_nice(t: &str) -> bool {
    const NICE: &[&str] = &[
        "plus",
        "advantage",
        "asset",
        "bonus",
        "desirable",
        "preferred",
        "preferably",
        "beneficial",
        "helpful",
        "welcome",
        "nice",
        "optional",
        "ideally",
        "great",
        "appreciated",
        "gern",
        "pluspunt",
        "pluspunten",
        "meerwaarde",
        "wenselijk",
        "bonuspunkte",
        "idealerweise",
        "wünschenswert",
        "wuenschenswert",
        "gerne",
        "runden",
        "pluspunkt",
        "pré",
        "voorkeur",
        "atout",
        "souhaité",
        "souhaitable",
        "apprécié",
        "deseable",
        "valorable",
        "valora",
        "pluspunkte",
        "vorteilhaft",
    ];
    NICE.contains(&t) || t.starts_with("vorteil")
}

/// A short line that opens an optional section ("Nice to have", "Preferred
/// qualifications", "Bonus points"). Narrower than [`is_nice`]: ordinary prose
/// ("We offer great benefits") must not open one.
pub(in crate::language_req) fn is_optional_heading(tokens: &[String]) -> bool {
    const WORDS: &[&str] = &[
        "plus",
        "pluses",
        "preferred",
        "optional",
        "desirable",
        "advantages",
        "assets",
        "wünschenswert",
        "wuenschenswert",
        "pluspunt",
        "pluspunten",
        "pluspunkte",
        "bonuspunkte",
        "wenselijk",
        "meerwaarde",
        "vorteile",
    ];
    tokens.iter().enumerate().any(|(i, t)| {
        WORDS.contains(&t.as_str())
            || (t == "nice" && tokens.get(i + 1).is_some_and(|n| n == "to"))
            || (t == "bonus" && tokens.get(i + 1).is_some_and(|n| n == "points"))
    })
}

/// A word that makes a short line a "Requirements"-style heading.
pub(in crate::language_req) fn is_requirements_heading_word(t: &str) -> bool {
    matches!(
        t,
        "requirements"
            | "qualifications"
            | "anforderungen"
            | "voraussetzungen"
            | "vereisten"
            | "profil"
            | "profile"
            | "exigences"
            | "requisitos"
    )
}

pub(in crate::language_req) fn is_required_cue(t: &str) -> bool {
    const REQ: &[&str] = &[
        "required",
        "requires",
        "mandatory",
        "must",
        "essential",
        "needed",
        "need",
        "erforderlich",
        "zwingend",
        "unabdingbar",
        "notwendig",
        "muss",
        "vereist",
        "verplicht",
        "noodzakelijk",
        "moet",
        "exigé",
        "requis",
        "obligatoire",
        "indispensable",
        "imprescindible",
        "obligatorio",
        "necesario",
        "requerido",
        "vorausgesetzt",
    ];
    REQ.contains(&t) || (t.starts_with("voraus") && !t.starts_with("voraussicht"))
}

/// Quality adjectives that mean "required" only next to a skill noun.
pub(in crate::language_req) fn is_quality(t: &str) -> bool {
    const Q: &[&str] = &[
        "good",
        "strong",
        "excellent",
        "advanced",
        "proficient",
        "sehr",
        "gute",
        "gutes",
        "gutem",
        "guten",
        "goede",
        "uitstekende",
        "excellente",
        "excelente",
        "solide",
        "ausgezeichnete",
        "ausgezeichneten",
        "perfekte",
    ];
    Q.contains(&t)
}

pub(in crate::language_req) fn is_skill_noun(t: &str) -> bool {
    const S: &[&str] = &[
        "skills",
        "skill",
        "knowledge",
        "command",
        "beheersing",
        "kennis",
        "written",
        "spoken",
        "wort",
        "schrift",
        "level",
        "niveau",
        "mastery",
        "maîtrise",
        "conocimientos",
        "dominio",
        "nivel",
        "proficiency",
        "fluency",
        "communication",
    ];
    S.contains(&t)
        || t.ends_with("kenntnisse")
        || t.ends_with("kenntnissen")
        || t.starts_with("taalvaardig")
}

/// Words that may follow a bare language name and keep it a language skill.
pub(in crate::language_req) fn may_follow_language(t: &str) -> bool {
    const PREP: &[&str] = &[
        "in",
        "at",
        "for",
        "with",
        "to",
        "is",
        "are",
        "be",
        "will",
        "would",
        "as",
        "on",
        "if",
        "must",
        "should",
        "von",
        "für",
        "fuer",
        "auf",
        "mit",
        "bei",
        "zur",
        "im",
        "ist",
        "sind",
        "wird",
        "wäre",
        "voor",
        "met",
        "zijn",
        "wordt",
        "pour",
        "con",
        "para",
        "est",
        "sont",
        "es",
        "son",
        "als",
        "comme",
        "como",
        "speaker",
        "speakers",
        "muttersprachler",
    ];
    PREP.contains(&t)
        || matches!(t, "," | ";" | "/" | "(" | ")")
        || is_conjunction(t)
        || is_or(t)
        || is_level_word(t)
        || is_language_noun(t)
        || is_skill_noun(t)
        || is_nice(t)
        || is_required_cue(t)
        || is_negation(t)
}

pub(in crate::language_req) fn is_or(t: &str) -> bool {
    matches!(
        t,
        "or" | "oder" | "of" | "ou" | "o" | "either" | "entweder" | "/"
    )
}

pub(in crate::language_req) fn is_conjunction(t: &str) -> bool {
    matches!(
        t,
        "and"
            | "und"
            | "en"
            | "et"
            | "y"
            | "e"
            | "sowie"
            | "also"
            | "auch"
            | "as"
            | "well"
            | "both"
            | "beide"
            | "beiden"
    )
}
