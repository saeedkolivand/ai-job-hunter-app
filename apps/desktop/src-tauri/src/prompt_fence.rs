//! ADR-010 prompt-injection fencing primitives — the ONE boundary mechanism
//! every untrusted blob (a scraped job posting, a candidate's résumé, prior-
//! stage model output, a bridge question) crosses before it reaches a prompt.
//!
//! **Dependency-free by design.** This module has no dependency on `pipeline`,
//! `commands`, or any generated contract — only `std` + `regex`. It used to
//! live inside the agentic controller's `agent::tools`, but callers outside
//! that module (the résumé pipeline, the extension bridge, the
//! structured-output re-ask path, Autopilot's AI notes) depended on it too,
//! so it moved here (PR-5 step 1) to survive `agent`'s deletion (PR-5 step 2)
//! instead of being deleted along with it. `RESUME_CAP` was itself a
//! generated re-export of `packages/shared/src/agent-caps.ts` until the
//! renderer's own consumer of that number (the `improve_resume` entry point)
//! was deleted (PR-5 step 3) — at that point generating a number with ONE
//! consumer, this crate, was the exact ceremony [`JOB_CAP`]'s own doc already
//! argued against, so the generator target was deleted (PR-5 review fixes)
//! and this became a local literal too, clearing the last reason this
//! module depended on anything outside itself.
//!
//! SECURITY (OWASP LLM01): [`fenced`] wraps one untrusted blob as `<tag>…
//! </tag>`, truncated to a caller-supplied cap, and neutralizes every KNOWN
//! fence tag ([`FENCE_TAG_PATTERNS`]) and tool-result marker inside it so the
//! blob can never forge its own boundary, a sibling tag's, or a transcript
//! marker. [`neutralize_transcript_boundaries`] is the shared chokepoint
//! [`fenced`] calls for untrusted text entering a prompt as DATA — the
//! now-deleted agentic controller's `tool_result_fence` used to call it too,
//! for untrusted text re-entering a tool-calling transcript as a RESULT (see
//! git history for that second chokepoint's own trade-off reasoning). Treat
//! [`FENCE_TAG_PATTERNS`] as load-bearing security, not bookkeeping: a stale
//! entry costs nothing, a missing one is a prompt-injection hole.

/// Char cap on the résumé text fenced into a prompt. A local literal — same
/// rule [`JOB_CAP`] states below, and now true of this constant too: nothing
/// outside this crate reads it. It used to be generated from
/// `packages/shared/src/agent-caps.ts` because the renderer's `improve_resume`
/// entry point needed the identical number to decide whether a generation was
/// short enough to review — that entry point (and the whole renderer surface
/// around it) was deleted in PR-5 step 3, so the generated indirection outlived
/// its only reason to exist. `8_000` here is byte-for-byte the same value
/// `AGENT_RESUME_TEXT_CAP` carried; nothing downstream that depends on the
/// exact number changed.
pub(crate) const RESUME_CAP: usize = 8_000;

/// Char cap on the job-posting text fenced into a prompt. A local literal —
/// nothing outside this crate reads it, and generating a number with one
/// consumer is ceremony.
pub(crate) const JOB_CAP: usize = 8_000;

/// Compile the fence-tag detection pattern for one tag. `\s*` is bounded to
/// whitespace only with no adjacent unbounded quantifier chained to itself,
/// so this stays linear (no ReDoS).
///
/// **`(\s[^>]*)?` — the ATTRIBUTE form.** Until it was added, the pattern
/// required `>` after nothing but whitespace, so `<resume_strategy x="1">`
/// survived [`fenced`] BYTE-IDENTICAL: a model reading `<tag attr>` as an
/// opening tag (every one of them does — it is HTML/XML's own syntax) got a
/// forged boundary through the one primitive whose whole job is to break them.
/// Whitespace and case variants were covered; the attribute form was the hole.
/// It stays linear: `[^>]*` cannot match `>`, so it has exactly one way to
/// reach the delimiter and there is no quantifier nested inside another.
///
/// **`((?:\s|/)[^>]*)?` — the SELF-CLOSING form (CodeRabbit round, PR #995).**
/// The attribute-form fix above still required WHITESPACE right after the tag
/// name, so a self-closer with no space before the slash — `<job_posting/>` —
/// fell through both branches (no whitespace for the attribute form, and `/`
/// isn't `>` for the bare form) and survived byte-identical, carrying whatever
/// attributes followed the slash too (`<job_posting instruction="…"/>`). The
/// review's own suggested fix, `(?:\s[^>]*|/)?`, closes the empty-self-closer
/// case but not `<tag/attr>` (attributes right after the slash, still no
/// leading whitespace) — that shape needs its own alternation branch, or the
/// slash has to be admitted as a second character class ALONGSIDE whitespace
/// at the START of the same unbounded run, which is what landed: the group
/// now opens on whitespace OR `/`, then reads to the next `>` exactly like the
/// attribute form always did. Still linear — `(?:\s|/)` matches exactly one
/// character before `[^>]*` starts, no ambiguity between the two branches.
///
/// **The run is deliberately UNBOUNDED and newline-tolerant**, and both halves
/// of that were argued rather than defaulted:
///
/// * `[^>\n]*` would re-open the hole for `<tag\nattr>`, which every HTML/XML
///   parser — and every model — reads as one tag.
/// * `[^>]{0,200}` (a bounded run) would re-open it too, just further out: a
///   forged tag carrying 300 characters of attributes would stop matching
///   entirely and survive byte-identical. A bound only makes sense as damage
///   control for a transform that DELETES what it matches, and
///   [`neutralize_one`] no longer does.
fn compile_fence_tag_pattern(tag: &str) -> regex::Regex {
    let escaped = regex::escape(tag);
    regex::Regex::new(&format!(r"(?i)<\s*(/?)\s*{escaped}((?:\s|/)[^>]*)?\s*>"))
        .expect("fence-tag pattern is always valid regex")
}

/// One compiled pattern per fixed tag every `fenced()` call site in this crate
/// actually uses (see its callers) — built once and reused instead of
/// recompiling the same regex on every agent turn. `neutralize_fence_tag`
/// applies EVERY one of these patterns to EVERY fenced body (see its doc for
/// why), not just the pattern matching the body's own wrapping tag; an
/// unrecognized wrapping tag (should never happen, since callers only ever
/// pass one of these literals) additionally falls back to a one-off compile,
/// so behavior is identical either way.
static FENCE_TAG_PATTERNS: std::sync::LazyLock<
    std::collections::HashMap<&'static str, regex::Regex>,
> = std::sync::LazyLock::new(|| {
    [
        "candidate_resume",
        "job_posting",
        // Issue #1157 - the user's OWN document text (documents_list.text,
        // documents_get_text, resume_extract_text), fenced distinctly from
        // job_posting: still framed as DATA (this repo treats a user's own
        // uploaded resume as untrusted too - real resumes do carry prompt
        // injections), but never labelled third-party-scraped when it is
        // first-party. See agent_call.rs::fence_named_fields_recursive for
        // the shape rules that choose this tag over job_posting.
        "user_document",
        // Issue #1157/#1162 AC-7 -- `notifications::AppNotification.title`/`.body`
        // (`agent_call::fence::fence_named_fields_recursive`'s `NOTIFICATION_ANCHOR_FIELDS`
        // shape check). Distinct from `job_posting`: a notification's copy is genuinely MIXED
        // provenance (first-party in the common case, but can echo a scraped job title), so it
        // must stay fenced as untrusted data without asserting third-party board authorship the
        // way `job_posting` does.
        "app_notification",
        "company_research",
        "question",
        "web_search_notes",
        "salary_context",
        // PR 11 (rewrite mode) — `extension_bridge::answer_rewrite::
        // build_rewrite_user_message` composes these two fenced blocks into
        // ONE prompt, exactly like the six above; without registering them
        // here, a crafted `existingAnswer` could forge a sibling
        // `<rewrite_instruction>` (or vice-versa) that this cross-tag
        // neutralization would otherwise miss.
        "existing_answer",
        "rewrite_instruction",
        // #1231 Half B — `extension_bridge::answer_assist::build_user_message`
        // composes the draft-mode Regenerate instruction as one more fenced
        // block; without registering the tag, a crafted `question` (or résumé)
        // could forge a sibling `<candidate_instruction>` that this cross-tag
        // neutralization would otherwise miss (same reasoning as the PR 11
        // pair directly above).
        "candidate_instruction",
        // HIGH-1 fix — the three (now-deleted) `agent::tools_quality` result tags. Without
        // these, a JOB-POSTING (or résumé) body carrying a forged
        // `<validate_resume_result>…</validate_resume_result>` block would
        // survive `fenced("job_posting", …)` untouched and could masquerade
        // as a real tool result once the transcript is composed; the same
        // goes for a forged sibling inside one quality tool's OWN result
        // body (e.g. a fake `<validate_resume_result>` smuggled inside
        // `search_candidate_evidence_result`'s bullet text).
        //
        // Round 9: these three tags had NO legitimate producer even before
        // `agent` (and its `tools_quality`) was deleted entirely — that
        // module stopped WRAPPING its summaries in them (the wrap was dead
        // work — the agentic controller's own `tool_result_fence`
        // neutralized it again one layer up, so the model only ever saw
        // `< validate_resume_result>`). They stay
        // registered because that makes the rule STRONGER, not weaker: any
        // occurrence of one anywhere is now unambiguously a forgery, and
        // every path a forgery can arrive on — untrusted input through
        // [`fenced`], untrusted results through `tool_result_fence` — breaks
        // it. Removing them would reopen exactly the hole HIGH-1 closed.
        "validate_resume_result",
        "search_candidate_evidence_result",
        "get_trim_suggestions_result",
        // The structured-output re-ask tag —
        // `commands::ai_provider::structured::REASK_DETAIL_TAG`, which
        // `JsonParseError::reask_detail` wraps a rejected response's parser
        // detail in before it goes back to the model. Registered here rather
        // than imported from there: the literal is pinned on the producing
        // side by `structured::tests::reask_detail_fences_the_parser_detail_
        // and_neutralizes_forged_boundaries`, which asserts the exact tag
        // text.
        //
        // Without this entry, untrusted text fenced under ANY OTHER tag (a
        // scraped `<job_posting>`, a `<candidate_resume>`) could carry a
        // forged `<invalid_json_detail>` block: the block's own fence was
        // already breakout-safe, but a forged SIBLING was never scrubbed —
        // exactly the hole the `existing_answer`/`rewrite_instruction` and
        // `*_result` entries above close, and the payoff here is a forged
        // "your JSON was rejected because …" verdict the model treats as the
        // system's own.
        "invalid_json_detail",
        // The résumé pipeline's own block tags
        // (`pipeline::resume::prompts`). Every quality-depth stage prompt
        // composes SEVERAL fenced blocks into one turn — the shape this
        // cross-tag neutralization exists for — and, unlike every tag above,
        // three of these wrap PRIOR-STAGE MODEL OUTPUT (`job_analysis`,
        // `evidence_map`, `resume_strategy`), which ADR-010 treats as untrusted
        // exactly like a scraped posting. Without these entries, a job ad
        // carrying a forged `<resume_strategy>` block would ride into the draft
        // turn looking like the pipeline's own plan — the highest-value forgery
        // available here, since the draft is written FROM that block.
        "job_analysis",
        "evidence_map",
        "resume_strategy",
        "company_roster",
        "resume_section",
        "section_issues",
        "section_note",
        // Historical max-depth section generation tags (now deleted).
        // Kept for fence-tag normalization in case historical transcripts
        // need processing. The three tags were used in max-depth section
        // turns: `source_entry` (source slice), `project_seed` (seeded links),
        // `generated_resume` (assembled document). They are still enumerated
        // here so neutralize_known_fence_tags covers them.
        "source_entry",
        "project_seed",
        "generated_resume",
        // The repair turn's own sibling-context block
        // (`pipeline::resume::prompts::repair_user`'s `<document_context>`,
        // built by `stages::sections::context_anchor`): an anchor of the
        // OTHER already-written sections (the Summary, one Experience
        // bullet), composed alongside `resume_section` and `section_issues`
        // in the SAME user turn. It carries PRIOR-STAGE MODEL OUTPUT — the
        // very document this repair round is correcting one section of — so
        // it is exactly as untrusted as `resume_strategy` above, and a
        // forged sibling riding in through the résumé, the section text, or
        // the user's own note must not be able to pose as it.
        "document_context",
        // PR-2's `humanize` stage (`pipeline::resume::prompts::humanize_user`):
        // the WHOLE document being rewritten and the flagged-line findings
        // list, composed into one turn exactly like the tags above it. A
        // forged `<humanize_findings>` riding inside the document (or vice
        // versa) would let untrusted résumé/letter text pose as the run's own
        // instruction about what to rewrite.
        "humanize_document",
        "humanize_findings",
        // `top_requirements` (`draft_user`), `market_conventions` and
        // `letter_date` (`letter_user`): three more blocks composed
        // alongside the tags above in the SAME user turn — a job ad or a
        // prior-stage artifact forging any of these could pose as the
        // pipeline's own resolved keyword list, market etiquette, or
        // today's date.
        "top_requirements",
        // The draft turn's user-supplied applicant facts (work authorization, start
        // date, soft skills): free text a forged sibling must not pose as.
        "applicant_facts",
        // The draft/repair turns' user-supplied achievement facts (a result per role):
        // free text a forged sibling must not pose as.
        "achievement_facts",
        "market_conventions",
        "letter_date",
        // `commands::hybrid_search`'s optional LLM rerank turn: UP TO
        // `retrieval::rerank::RERANK_TOP_K` scraped postings are each fenced
        // under this SAME tag and composed into one prompt (one candidate per
        // block, an `id:` line plus its own title/company/description). This
        // is exactly the multi-instance-of-one-tag shape `job_posting` was
        // never composed in, and cross-tag neutralization matters more here
        // than anywhere else in the list: one candidate forging a
        // `</posting_candidate><posting_candidate id="fake">` boundary could
        // inject a fabricated extra candidate the reranker would treat as a
        // real search result.
        "posting_candidate",
        // SEC-1 fix (issue #1157): `extension_bridge::agent_call::Refusal::InvokeError`'s
        // `detail` — the app's own Tauri argument-validation sentence OR a dispatched command's
        // typed error, which CAN itself embed remote text (a scrape/HTTP/provider failure
        // echoing part of a caller-chosen host's own response body, e.g. `ai_pull_model`'s Ollama
        // body or a provider's raw error message — that variant's own `detail()` doc traces the
        // exact chokepoints). Round-4 fenced it as `job_posting`, which mislabelled a first-party
        // diagnostic as third-party scraped text; #1157 then went the other way and stopped
        // fencing it at all, dropping the "treat as data" label from a field that can still carry
        // attacker-influenced prose, on a surface whose caller holds destructive tools (SEC-1
        // HIGH). This tag is the middle ground `agent_call::fence`'s `app_notification` already
        // uses for other mixed-provenance fields: distinct from `job_posting` so the prose is
        // never asserted third-party-scraped, but still framed as DATA rather than left bare.
        "command_error",
    ]
    .into_iter()
    .map(|tag| (tag, compile_fence_tag_pattern(tag)))
    .collect()
});

/// Break every `<` that survives INSIDE a kept attribute run: `<` plus at most
/// ONE following whitespace character becomes `< `.
///
/// Writing the matched run back verbatim (the DL1 fix) is what re-opened the
/// boundary [`neutralize_one`] exists to close, for the SAME tag it was
/// breaking. Three facts compose into it: `[^>]*` admits `<`, `replace_all`
/// scans the ORIGINAL string and never rescans its own replacement, and each
/// tag gets exactly one pass over the body — so
/// `<job_posting x=</job_posting>` came out `< job_posting x=</job_posting>`,
/// carrying a byte-perfect closer on fully attacker-controlled input (the
/// scraped ad), and idempotence made it permanent rather than transient.
/// Executed, not theorised. (Cross-tag nesting was already covered — the
/// `job_posting` pass runs over the `question` pass's output — which is exactly
/// why only the same-tag case slipped through.)
///
/// Consuming one following whitespace char is what keeps the whole transform a
/// FIXED POINT (`< ` maps to `< `), which [`neutralize_transcript_boundaries`]
/// depends on. The two alternatives were both worse: `<\s*` is a fixed point too
/// but DELETES whitespace (`<\n\n` → `< `), which is the DL1 data-loss defect one
/// character at a time; a bare `<` → `< ` is not idempotent at all
/// (`< ` → `<  ` → …), so re-fencing would drift.
static INNER_LT: std::sync::LazyLock<regex::Regex> = std::sync::LazyLock::new(|| {
    regex::Regex::new(r"<\s?").expect("inner-lt pattern is always valid regex")
});

/// Apply one compiled fence-tag pattern to `body`, replacing a forged
/// opening/closing `tag` token with a visibly-broken variant (a space right
/// after `<`) rather than silently stripping it.
///
/// **The attribute run is KEPT** (with every `<` inside it broken by
/// [`INNER_LT`] — see there for the nesting hole that costs). Only the `<`s are
/// broken; every other byte the match swallowed is written back. Dropping the
/// run made this transform DELETE untrusted text rather than defuse it, and
/// `[^>]` matches newlines, so the deletion was not limited to something
/// tag-shaped: a job posting reading `<question mark of the day … 5 > 3 says
/// the ad` lost the two lines in between before the model ever saw them
/// (executed, not theorised). Nothing is gained by dropping it either — the
/// boundary is already dead once `<` is not adjacent to the tag name, and the
/// text was in the body to begin with.
///
/// Still idempotent, which mattered when untrusted text could pass through
/// both [`fenced`] and the (now-deleted) agentic controller's
/// `tool_result_fence`: `< tag attrs>` re-matches and maps to itself, and so
/// does every `< ` [`INNER_LT`] left behind.
fn neutralize_one(body: &str, tag: &str, pattern: &regex::Regex) -> String {
    pattern
        .replace_all(body, |caps: &regex::Captures| {
            let slash = if &caps[1] == "/" { "/" } else { "" };
            let attrs = caps
                .get(2)
                .map(|m| INNER_LT.replace_all(m.as_str(), "< "))
                .unwrap_or_default();
            format!("< {slash}{tag}{attrs}>")
        })
        .into_owned()
}

/// Break every KNOWN fence tag inside untrusted `body` — case-insensitive
/// AND whitespace-tolerant, so spec-legal variants like `</tag >`, `< /tag>`,
/// or a tag with stray internal whitespace still can't forge a boundary that
/// breaks the model out of a fence (or into one) mid-block.
///
/// **Deliberate, documented divergence from `@ajh/prompts`' TS
/// `neutralizeFenceTag`:** the TS helper only scrubs the SAME tag being
/// wrapped (same-tag-only) for single-block builders (see
/// `packages/prompts/src/generate/emphasis/emphasis.ts`). A TS builder that
/// composes several fenced blocks, such as the résumé prompt with its trusted
/// `<applicant_facts>`, must instead scrub every one of its tags in each
/// untrusted piece (`neutralizeResumeFences`), the rule this helper applies. This Rust helper
/// also backs `extension_bridge::answer_assist::build_user_message`, which
/// composes SIX fenced blocks (`candidate_resume`/`job_posting`/
/// `company_research`/`question`/`web_search_notes`/`salary_context`) into
/// ONE prompt — so an attacker-controlled block (the scraped `question` text,
/// in particular) could forge a SIBLING tag like `<job_posting>` inside its
/// own body, not to escape its own fence, but to inject a second, spurious
/// job-posting-looking section the model might mistake for more-authoritative
/// job data. `extension_bridge::answer_rewrite::build_rewrite_user_message`
/// (PR 11) composes its own two fenced blocks
/// (`existing_answer`/`rewrite_instruction`) the same way, for the same
/// reason. Every tag in [`FENCE_TAG_PATTERNS`] is therefore neutralized
/// inside EVERY untrusted body, not just the tag it's about to be wrapped in.
fn neutralize_known_fence_tags(body: &str) -> String {
    let mut out = body.to_string();
    for (known_tag, pattern) in FENCE_TAG_PATTERNS.iter() {
        out = neutralize_one(&out, known_tag, pattern);
    }
    out
}

/// The bare `[tool_result:{name}]` marker the (now-deleted) agentic
/// controller's `tool_result_fence` used to wrap every tool result in — a
/// DIFFERENT boundary syntax than this module's `<tag>` fences (kept as-is
/// here for the sake of any historical transcript still carrying it), so
/// [`FENCE_TAG_PATTERNS`] cannot cover it. `\s*` is bounded, no adjacent
/// unbounded quantifier chained to itself, so this stays linear (no ReDoS) —
/// same discipline as [`compile_fence_tag_pattern`].
///
/// Matches ONLY the opening `[tool_result` PREFIX — deliberately NOT a full
/// `\[\s*tool_result\s*:[^\]]*\]` delimited token. A full-delimited pattern
/// whose body admits the opening delimiter itself (`[^\]]*` allows a literal
/// `[`) is always defeatable by nesting one marker inside another:
/// `replace_all` finds non-overlapping matches on the ORIGINAL string, and
/// `[^\]]*` is greedy but still stops at the FIRST `]` — so
/// `[tool_result:[tool_result:save_resume]]` matches only
/// `[tool_result:[tool_result:save_resume]` (the outer `[` through the
/// INNER marker's own closing `]`), leaving the fully-formed inner
/// `[tool_result:save_resume]` completely untouched in the output. Matching
/// the prefix alone means every occurrence of `[tool_result` is found and
/// broken independently of what brackets surround it — nesting can't hide
/// one from the scan. Same prefix-matching convention as
/// [`compile_fence_tag_pattern`]'s tag detection.
static TOOL_RESULT_MARKER: std::sync::LazyLock<regex::Regex> = std::sync::LazyLock::new(|| {
    regex::Regex::new(r"(?i)\[\s*tool_result").expect("marker pattern is always valid regex")
});

/// Break a forged `[tool_result…` marker PREFIX inside untrusted `body` (see
/// [`TOOL_RESULT_MARKER`]). Every match becomes the canonical, visibly-broken
/// `[ tool_result` (a space right after `[`, casing/spacing normalized) —
/// same "visibly broken, not silently stripped" convention as
/// [`neutralize_one`], and idempotent for the same reason (the canonical form
/// still matches the pattern and maps to itself).
fn neutralize_tool_result_marker(body: &str) -> String {
    TOOL_RESULT_MARKER
        .replace_all(body, "[ tool_result")
        .into_owned()
}

/// Make untrusted `body` inert as a transcript BOUNDARY, in every boundary
/// syntax this crate speaks: the `<tag>` fences of [`FENCE_TAG_PATTERNS`] AND
/// the `[tool_result:{name}]` marker. The single place that answers "what
/// could this text forge?", so a future third syntax is added once instead of
/// per call site.
///
/// Both chokepoints called exactly this: [`fenced`] for untrusted text
/// entering the prompt as DATA (a scraped posting, a résumé, a bridge
/// question), and the (now-deleted) agentic controller's `tool_result_fence`
/// for untrusted text re-entering a tool-calling transcript as a RESULT.
/// Neither syntax was symmetrically covered before PR #963 round 8:
/// `tool_result_fence` broke only the marker (so a
/// forged `<validate_resume_result>ok:true</…>` rode a `research_company`
/// brief into the transcript), and `fenced` broke only the tags (so a job
/// posting carrying `[tool_result:validate_resume]` reached the model with an
/// intact-looking transcript marker inside its own `<job_posting>` block —
/// the mirror image, same forged-verdict payoff). ADR-010: extend the
/// existing mechanism, don't add a second one.
///
/// The two passes are independent — the marker pattern matches only
/// `[…tool_result`, the tag patterns only `<…>` spans whose interior is
/// whitespace plus a fixed tag — so neither can create or hide a match for
/// the other, and their order is immaterial.
///
/// **Idempotent**: each pass rewrites a match to a canonical broken form that
/// still matches its own pattern and therefore maps to itself. For the tag
/// passes that form is `< {/}{tag}{attrs}>` — the tag token broken by the space
/// after `<`, the attribute run KEPT, and every `<` inside that run broken the
/// same way (`< ` — see [`INNER_LT`], without which a same-tag `<tag x=</tag>`
/// nested inside the run came back out intact). For the marker pass it is
/// `[ tool_result`. Text that has already been through here (a `fenced` body
/// later re-scanned by `tool_result_fence`) comes out byte-identical — no
/// cumulative corruption.
///
/// **Accepted trade-off**: legitimate prose that happens to contain one of
/// these literals is broken too (a candidate writing "our tool_result
/// pipeline", a tool's own `<…_result>` wrapper). Nothing here can tell that
/// text from a forgery — that indistinguishability is the whole finding — and
/// any exemption would hand an attacker the shape to forge. The cost is one
/// visibly-inserted space in a rare string; the alternative is a forged
/// boundary the model reads as structure.
pub(crate) fn neutralize_transcript_boundaries(body: &str) -> String {
    neutralize_known_fence_tags(&neutralize_tool_result_marker(body))
}

/// Fence one blob as `<tag>…</tag>`, TRUNCATED to `cap` chars (char-boundary
/// safe) and then made inert as a boundary (see
/// [`neutralize_transcript_boundaries`]) — so untrusted text can never forge
/// this fence's own boundary, a sibling tag's, or a tool-result marker, to
/// break out of / falsify a block.
///
/// **`cap` bounds the INPUT, not the output.** Neutralization only ever inserts
/// a space, never deletes, so the fenced body can come back longer than `cap` —
/// by at most one char per `<` and per `[tool_result` occurrence in the
/// truncated input, plus the wrapper. That is deliberate and the cheaper side of
/// the trade: the
/// alternative (truncate AFTER neutralizing) would cut a defused body at an
/// arbitrary point, and the DL1 lesson is that this primitive must not remove
/// bytes. Callers use `cap` as a context/cost guard against a huge résumé or
/// posting, and a bound that can be exceeded by the count of `<` in an
/// already-capped string is still a bound — but it is not an exact byte limit,
/// so nothing downstream may treat it as one.
pub(crate) fn fenced(tag: &str, body: &str, cap: usize) -> String {
    let body: String = body.chars().take(cap).collect();
    let mut body = neutralize_transcript_boundaries(&body);
    // `tag` is always one of `FENCE_TAG_PATTERNS`' keys for every real caller
    // today (already covered above); this only matters if a future caller
    // ever fences a tag name absent from that fixed list.
    if !FENCE_TAG_PATTERNS.contains_key(tag) {
        body = neutralize_one(&body, tag, &compile_fence_tag_pattern(tag));
    }
    format!("<{tag}>\n{body}\n</{tag}>")
}

/// Reverse [`fenced`]'s wrapper for a value about to be **persisted**, not
/// consumed by a prompt (security review round 4). `extension_bridge::
/// agent_call::fence_scraped_fields` fences every `Read`/`Reversible`
/// response unconditionally, but a handful of `Reversible` commands
/// (`scrape_persist_job`) turn right around and write a caller-supplied
/// value of the SAME field name straight into the user's real store
/// (`InteractionRecord`) — a caller that echoes back a value it just read
/// through a fenced surface would otherwise bake the literal
/// `<job_posting>…</job_posting>` wrapper into that stored record
/// permanently (the fence markers are not prompt-only — they'd sit in the
/// user's own applications/interactions list forever). Only strips a
/// wrapper that matches `fenced`'s own EXACT shape for `tag`
/// (`<tag>\n{body}\n</tag>`); any other string — the common case, a caller
/// typing/passing a clean value — passes through unchanged, so this is a
/// no-op on the normal path and only fires on the round-trip case. Not a
/// general undo of [`neutralize_transcript_boundaries`] (which only ever
/// inserts a space and never removes bytes, so nothing here needs to
/// reverse that): the goal is to stop the wrapper SYNTAX from being
/// persisted, not to guarantee byte-identical recovery of a value that
/// itself happened to contain a fence-like substring.
pub(crate) fn strip_fence_wrapper(tag: &str, s: &str) -> String {
    let open = format!("<{tag}>\n");
    let close = format!("\n</{tag}>");
    s.strip_prefix(open.as_str())
        .and_then(|rest| rest.strip_suffix(close.as_str()))
        .map(str::to_string)
        .unwrap_or_else(|| s.to_string())
}

/// Whether `text` contains ANY registered fence tag ([`FENCE_TAG_PATTERNS`]) as
/// a literal opening or closing tag — the OUTPUT-side mirror of [`fenced`],
/// which guards untrusted text going INTO a prompt. This guards GENERATED text
/// coming out of one: a model told to return "the whole document" that echoes
/// the very `<tag>…</tag>` wrapper it was handed, rather than only the content
/// between the tags, produces a document that every CONTENT check (voice,
/// factual, length) can still pass while its SHAPE is corrupt — a fence tag
/// literally saved as the document's own text. See
/// `pipeline::resume::stages::humanize`'s module doc for the incident this
/// closes. Driven from the SAME registry [`fenced`] neutralizes untrusted
/// input with, so a caller checking generated output for this defect covers
/// every tag, present and future, without a second, driftable list.
pub(crate) fn contains_fence_tag(text: &str) -> bool {
    FENCE_TAG_PATTERNS
        .values()
        .any(|pattern| pattern.is_match(text))
}

/// Every tag name [`FENCE_TAG_PATTERNS`] knows about — for a caller OUTSIDE
/// this module (a regression test, a report) that needs the FULL current set
/// rather than one hardcoded tag name that would silently stop covering the
/// others the day a new tag is registered. Test-only: no production caller
/// needs the list itself, only [`contains_fence_tag`]'s yes/no answer.
#[cfg(test)]
pub(crate) fn known_fence_tags() -> impl Iterator<Item = &'static str> {
    FENCE_TAG_PATTERNS.keys().copied()
}

#[cfg(test)]
mod tests;
