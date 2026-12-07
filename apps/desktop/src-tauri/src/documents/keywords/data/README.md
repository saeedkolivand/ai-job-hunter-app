# Bundled skills lexicon (ESCO)

Offline skill labels behind the tiered keyword coverage (`../skills.rs`, issue #1650). Compiled into the
binary with `include_str!`; **nothing here is fetched at build time or at runtime.**

| File                | Content                                                                          |
| ------------------- | -------------------------------------------------------------------------------- |
| `esco_skills_en.tsv` | English ESCO skill labels (preferred + alternative), `label<TAB>tier`            |
| `esco_skills_de.tsv` | German ESCO skill labels, same shape                                             |

`tier` is `s` (soft skill) when ESCO's reuse level for the concept is _transversal_, `h` (hard skill) for
everything else. Labels are lowercase, deduplicated, at most four words, with the `(…)` disambiguation
qualifier removed (`python (computer programming)` → `python`); three- and four-word labels of
occupation-specific concepts are dropped. Occupations are not included. ESCO is the base only: the hand-curated
tech and soft-skill supplements, and the list of ordinary words removed again, live in
`tech_supplement.txt`, `soft_supplement.txt` and `generic_words.txt` in this directory and survive regeneration.

## Regenerate

`node scripts/build-esco-skills.mjs [cacheDir]` — walks the public ESCO web service
(`https://ec.europa.eu/esco/api`, taxonomy → concept → skill; the search endpoint caps at 200 hits), keeps
the EN/DE labels, writes both files. Network is used only by this script. A few concepts answer HTTP 500
upstream and are skipped with a warning (the generation of this snapshot reached 13 088 of 13 485 published
skills); re-run to retry them. Pass a `cacheDir` outside the repo to keep the raw fetch resumable.

## Licence and attribution

ESCO is © European Union. Per the ESCO FAQ (esco.ec.europa.eu → About ESCO → FAQ) and Commission Decision
2011/833/EU on the reuse of Commission documents, it "can be downloaded, used, reproduced and reused for any
purpose and by any interested party free of charge", under two conditions:

1. **Acknowledge the use** with the statement _"This service uses the ESCO classification of the European
   Commission."_ — shipped in the app at Settings → About (`settings.about.dataAttribution`, en + de).
2. **Any modified or adapted version must be clearly indicated as such.** These files are a reduced,
   adapted derivative (two languages, labels only, qualifiers stripped, four-word cap); the attribution
   line says so.
