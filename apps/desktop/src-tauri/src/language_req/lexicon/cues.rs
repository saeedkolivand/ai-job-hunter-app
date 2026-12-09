//! Requirement, negation and level cue words for [`super::super::detect`].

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

/// Level word for `t`, in priority order handled by the caller.
pub(in crate::language_req) fn is_fluent(t: &str) -> bool {
    [
        "fluent",
        "fluency",
        "fluently",
        "fließend",
        "fliessend",
        "vloeiend",
        "courant",
        "couramment",
        "fluido",
        "fluidez",
    ]
    .iter()
    .any(|p| t.starts_with(p))
}

pub(in crate::language_req) fn is_native(t: &str) -> bool {
    [
        "native",
        "muttersprach",
        "moedertaal",
        "nativo",
        "maternelle",
    ]
    .iter()
    .any(|p| t.starts_with(p))
        || t == "mother"
}

pub(in crate::language_req) fn is_business(t: &str) -> bool {
    t.starts_with("verhandlungssicher") || t.starts_with("geschäftssicher")
}

pub(in crate::language_req) fn cefr(t: &str) -> Option<&'static str> {
    ["a1", "a2", "b1", "b2", "c1", "c2"]
        .iter()
        .position(|l| *l == t)
        .map(|i| ["A1", "A2", "B1", "B2", "C1", "C2"][i])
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
