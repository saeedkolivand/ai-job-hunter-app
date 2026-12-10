//! Proficiency-level words: fluent, business, native and CEFR.

/// `words[i]` states native proficiency. A bare "native" does not: "React Native" is a framework.
pub(in crate::language_req) fn native_at(words: &[String], i: usize) -> bool {
    let t = words[i].as_str();
    if t == "native" {
        let next = words.get(i + 1).map(String::as_str);
        return matches!(
            next,
            Some(
                "speaker"
                    | "speakers"
                    | "level"
                    | "proficiency"
                    | "fluency"
                    | "command"
                    | "knowledge"
                    | "skills"
            )
        );
    }
    t.starts_with("muttersprach")
        || matches!(
            t,
            "moedertaal" | "nativo" | "nativa" | "natif" | "maternelle" | "tongue"
        )
}

/// A level word on its own token, for deciding whether a bare language name stands as a skill.
pub(in crate::language_req) fn is_level_word(t: &str) -> bool {
    is_fluent(t)
        || is_business(t)
        || cefr(t).is_some()
        || t == "native"
        || t.starts_with("muttersprach")
        || matches!(t, "nativo" | "nativa" | "natif" | "moedertaal")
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

pub(in crate::language_req) fn is_business(t: &str) -> bool {
    t.starts_with("verhandlungssicher") || t.starts_with("geschäftssicher")
}

pub(in crate::language_req) fn cefr(t: &str) -> Option<&'static str> {
    ["a1", "a2", "b1", "b2", "c1", "c2"]
        .iter()
        .position(|l| *l == t)
        .map(|i| ["A1", "A2", "B1", "B2", "C1", "C2"][i])
}
