# Security Policy

Thanks for helping keep **AI Job Hunter** and its users safe.

## Supported versions

AI Job Hunter ships frequently from `main`. Security fixes land in the **latest release**; please reproduce on the most recent version from the [Releases](https://github.com/saeedkolivand/ai-job-hunter-app/releases) page (or current `main`) before reporting.

| Version        | Supported           |
| -------------- | ------------------- |
| Latest release | ✅                  |
| Older releases | ❌ (please upgrade) |

## Reporting a vulnerability

**Please do not open a public issue, PR, or discussion for security problems.**

Report privately through one of:

1. **GitHub Private Vulnerability Reporting** (preferred): open the repository's **[Security → Report a vulnerability](https://github.com/saeedkolivand/ai-job-hunter-app/security/advisories/new)** form. This keeps the report private until a fix is ready.
2. **Email**: `saeedkolivand1997@gmail.com` with the subject `SECURITY: ai-job-hunter`.

Please include:

- A clear description and the impact (what an attacker can do).
- Steps to reproduce, a proof-of-concept, and affected version / OS.
- Any relevant logs or configuration, **with secrets redacted**.

### What to expect

- **Acknowledgement** within ~5 business days.
- An assessment and, if accepted, a fix targeted at the next release.
- Coordinated disclosure: we'll agree on timing with you and credit you in the release notes unless you prefer to stay anonymous.

## Scope

**In scope**: the desktop application and this repository, including the Rust core and IPC surface (`#[tauri::command]` handlers), credential storage, AI-provider request handling and prompt construction, browser automation / scraping, document import/OCR, the local data stores, the auto-updater, and the build/dependency supply chain.

**Out of scope**

- Vulnerabilities in **third-party AI providers** (OpenAI, Anthropic, Google, Ollama, LM Studio, CLI agents) or **job boards**: report those to the respective vendor.
- Issues that require a **already-compromised machine** or physical access to the user's device.
- Findings against your **own** configured infrastructure (e.g. your self-hosted OpenAI-compatible server).
- Missing hardening that has no demonstrated exploit (e.g. "best-practice" suggestions without impact).

## Security posture

AI Job Hunter is built local-first to minimize attack surface:

- **Local-first**: your jobs, résumés, generations, applications, and tracked job data live in a local database on your machine; there is **no app-operated backend** collecting them, and no behavioural analytics. **Two things happen automatically, without you asking:** the app checks for updates (GitHub, 10 s after launch then every 4 h, transmitting only your app version and OS/architecture), and sends crash reports to Sentry (error + stack trace, OS, app version, the install type such as snap or Windows installer, the name of the app command that was running, and, for a startup storage failure, which internal store failed and its error code — no paths, no data) when the app breaks — the latter is on by default, asked at first run, revocable in Settings → Privacy, and redacted of paths/links/hosts/e-mails/credentials before transmission. The app's other outbound calls go to services you configure or invoke: the AI provider you configure (which receives the résumé and job text you ask it to generate from), job-board scraping (including the Adzuna, JSearch/RapidAPI, Jooble, Apify and freehire aggregator tiers — freehire being the one that needs no key, tried last), an optional opt-in web search (the AI provider's own, then a SearXNG-compatible server you set — SearXNG or RustXNG, no key, queries go to that server — then Exa when a key is stored; the next runs only when one fails on billing or sign-in), user-typed location autocomplete (Photon, with offline fallback), a user-started “Research company” on a saved company (the exact company name goes to GDELT for news, the GitHub organisation linked on the company’s own website goes to api.github.com for its public repositories, and the website’s domain goes to Wikidata; two AI steps go to your configured local Ollama model when one is available, otherwise to your active provider (possibly a cloud service): the text of the company’s own web pages to write the brief, then the brief, its open-role titles and your default or chosen résumé text for the “why you fit” step; the result is stored on this device and is part of backup, restore, sync and factory reset), the website suggestion on a company page that has no website yet (only after you click “Suggest a website” does the exact company name go to Wikidata, which may name its official website; you confirm it before anything is saved), opt-in company-logo enrichment (Clearbit, default **off**), opt-in email-confirmation watching via IMAP (credential user-supplied and OS-keychain-backed; email content never leaves the device), opt-in self-hosted sync between your own devices (default **off**; it sends the same data an app backup holds — applications and their status history, documents, generations, contact profile, job preferences and AI provider routing, never passwords or API keys — only to a sync server **you** configure, with an OS-keychain-backed token), and your optional profile import from GitHub or LinkedIn. Neither the update check nor the crash report ever includes your documents or job data, and the browser extension is excluded entirely from all reporting (see [ADR 0005](docs/knowledge/decision-records/0005-network-egress-privacy-boundary.md)).
- **Credentials in the OS keychain**: API keys and board credentials are stored encrypted via the OS keychain, never in plain text or config files.
- **Untrusted external content is fenced**: web-sourced company research is wrapped in an untrusted block before reaching any prompt (reference-only; the model is told to ignore embedded instructions), and AI output is treated as untrusted by the renderer.
- **Strict IPC boundary**: the renderer talks to the Rust core only through a typed, validated contract; request shapes are generated from shared schemas.
- **Supply-chain gates**: `cargo-deny` and `cargo-machete` run in CI alongside the lint/type/test/clippy gates.

Thank you for reporting responsibly. 🙏
