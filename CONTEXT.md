# Context

Domain glossary. Terms and one-line meanings only; behaviour lives in the code and the ADRs.

## Ghost-job signals

- **Ghost signals**: Advisory hints that a posting may be stale or recycled. They never filter or hide a posting.
- **Open long**: The posting has been seen for a long time, measured from the first time we saw it.
- **Repost**: A posting that disappeared from a source that could have shown it, then came back there.
- **Source**: One board plus one search; the unit a repost is judged against.
- **Search pair**: One job title plus one location. A search over several titles and locations runs each pair once, and each pair is its own search for a source.

## Export

- **ATS view**: What an applicant-tracking system extracts from an exported résumé, judged per field as found, missing or suspicious. Advisory only.
- **Output language**: The language a generated résumé and cover letter are written in. The user's choice; "Match job ad" (the default) uses the job ad's language; re-tailoring a document keeps the language of its earlier run. Distinct from the app's UI language.
- **Applicant preferences**: Facts about the user that a résumé can't answer, entered by the user: salary expectation, earliest start, notice period, remote preference, work authorization, soft skills. The résumé summary may state only work authorization, earliest start and soft skills; letters and application answers may state any of them.
- **Achievement fact**: A result the user supplied for one role (a company and job title), usually a metric. Kept apart from every résumé, never written into one, and treated by generation as source truth for any résumé that holds that role.
- **Missing metrics**: The bullets of a generated résumé that state no number, listed after generation so the user can answer each with an Achievement fact. Generation never invents the number itself.
- **Page target**: How many pages a generated résumé aims to fit. The market's norm by default; the user's last choice is remembered. Generation writes to it and the trim suggestions measure against it.
- **Document font**: The font family and body size of an exported résumé and its cover letter. The template's own by default; the user's last choice is remembered.

## Résumés

- **Base résumé**: A résumé in the user's library that the user has marked as standing for one kind of role they apply to (for example frontend developer or product engineer); its title names the role. It is the starting point for tailoring and the résumé a job is scored against. A user may keep several; a role is a base résumé, not a separate thing. Unmarked library documents are not base résumés, except the default résumé while none is marked.
- **Default résumé**: The one library résumé used where no job is involved, and as the only base résumé when none is marked.
- **Best fit**: The base résumé a job scores highest against. A job uses its best fit unless the user picked another base résumé for that job; the user's pick sticks.

## Match score

- **Job keyword**: A term from the job ad's own content that the match score looks for in the résumé. Recognised boilerplate (benefits, equal-opportunity and legal notices, company blurbs) is stripped first and is not a job keyword.
- **Hard skill**: A job keyword found in the bundled skills list (a tool, technology, method or qualification). Weighs most in the match score.
- **Soft skill**: A transversal job keyword such as communication or teamwork. Weighs less than a hard skill.

## Outcome insights

- **Positive reply**: An applied application that ever reached screening, interviewing, offer or accepted, whatever its status is now.
- **Rejected**: An applied application closed as rejected without ever reaching a positive stage.
- **No reply**: An applied application that has sat unanswered at applied past the cutoff (`NO_REPLY_AFTER_DAYS` in `insights/mod.rs`).
- **Pending**: An applied application not yet decided: still within the no-reply cutoff, or in progress without a positive stage.
- **Tailored**: Generated for that posting, as opposed to a résumé or letter reused as-is.
- **Volume nudge**: A gentle, advisory "slow down and tailor" signal when many recent applications were untailored or near-copies. Thresholds live in `insights/mod.rs`.

## Company discovery

- **Nearby company**: An organisation found on OpenStreetMap within the chosen radius of a location. Transient; stored only once one of its contacts is saved.
- **Company category**: A user-facing industry bucket mapped to OpenStreetMap tags.
- **Watched company**: A starred ATS company (board + slug) that autopilot scrapes. A nearby company is not one.
- **Company contact**: A person (name, role, email) or generic inbox found for a company and saved by the user. Distinct from a **referral contact**, which belongs to one job posting.
- **Contact lookup**: An on-demand search for one company's emails and hiring people: its own website (names via your AI provider, local first), public company registers, Wikidata, and Hunter if you added a key.
