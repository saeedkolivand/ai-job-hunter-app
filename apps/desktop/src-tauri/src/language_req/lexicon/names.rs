//! Language names (EN / DE / NL / FR / ES) and the words that qualify them. Tokens are lowercase.

/// `(code, bare names, adjectival forms)`. A bare name ("Deutsch", "German")
/// names the language on its own; an adjectival form ("deutschen") only counts
/// when a language noun follows ("der deutschen Sprache"), which is what keeps
/// "Deutsche Bank" and "der deutsche Markt" out.
pub(in crate::language_req) const LANGUAGES: &[(&str, &[&str], &[&str])] = &[
    (
        "de",
        &["german", "deutsch", "duits", "allemand", "aleman", "alemán"],
        &[
            "deutsche",
            "deutschen",
            "deutscher",
            "deutsches",
            "deutschem",
            "duitse",
            "allemande",
            "alemana",
        ],
    ),
    (
        "nl",
        &[
            "dutch",
            "niederländisch",
            "niederlandisch",
            "holländisch",
            "nederlands",
            "néerlandais",
            "neerlandais",
            "neerlandés",
            "neerlandes",
        ],
        &[
            "niederländische",
            "niederländischen",
            "niederländischer",
            "niederländisches",
            "nederlandse",
            "néerlandaise",
            "neerlandaise",
        ],
    ),
    (
        "en",
        &[
            "english", "englisch", "engels", "anglais", "inglés", "ingles",
        ],
        &[
            "englische",
            "englischen",
            "englischer",
            "englisches",
            "engelse",
            "anglaise",
            "inglesa",
        ],
    ),
    (
        "fr",
        &[
            "french",
            "französisch",
            "franzosisch",
            "frans",
            "français",
            "francais",
            "francés",
            "frances",
        ],
        &[
            "französische",
            "französischen",
            "französischer",
            "französisches",
            "franse",
            "française",
            "francaise",
            "francesa",
        ],
    ),
    (
        "es",
        &[
            "spanish", "spanisch", "spaans", "espagnol", "español", "espanol",
        ],
        &[
            "spanische",
            "spanischen",
            "spanischer",
            "spanisches",
            "spaanse",
            "espagnole",
            "española",
            "espanola",
        ],
    ),
];

const COMPOUND_SUFFIXES: &[&str] = &[
    "sprachkenntnisse",
    "sprachkenntnissen",
    "kenntnisse",
    "kenntnissen",
    "kenntnis",
];

/// Language code for a bare name or a `<name>kenntnisse` compound.
pub(in crate::language_req) fn bare_language(token: &str) -> Option<&'static str> {
    let find = |t: &str| {
        LANGUAGES
            .iter()
            .find(|(_, bare, _)| bare.contains(&t))
            .map(|(c, _, _)| *c)
    };
    find(token).or_else(|| {
        COMPOUND_SUFFIXES
            .iter()
            .find_map(|s| token.strip_suffix(s).and_then(find))
    })
}

pub(in crate::language_req) fn adjectival_language(token: &str) -> Option<&'static str> {
    LANGUAGES
        .iter()
        .find(|(_, _, adj)| adj.contains(&token))
        .map(|(c, _, _)| *c)
}

/// A noun that makes a preceding adjectival language a language ("deutschen Sprache").
pub(in crate::language_req) fn is_language_noun(t: &str) -> bool {
    [
        "sprach",
        "taal",
        "langue",
        "language",
        "idioma",
        "lengua",
        "kenntnis",
        "muttersprach",
    ]
    .iter()
    .any(|p| t.starts_with(p))
}

/// Words after a bare language name that make it a place/market/entity, not a skill.
pub(in crate::language_req) fn is_non_skill_noun(t: &str) -> bool {
    const NOUNS: &[&str] = &[
        "office",
        "offices",
        "market",
        "markets",
        "client",
        "clients",
        "customer",
        "customers",
        "company",
        "companies",
        "entity",
        "subsidiary",
        "headquarters",
        "hq",
        "law",
        "laws",
        "tax",
        "labor",
        "labour",
        "regulation",
        "regulations",
        "engineering",
        "government",
        "speaking",
        "speakers",
        "based",
        "branch",
        "kunden",
        "markt",
        "niederlassung",
        "standort",
        "gesellschaft",
        "klanten",
        "markt",
        "kantoor",
    ];
    NOUNS.contains(&t)
}
