#!/usr/bin/env node
/**
 * Regenerate the bundled offline skills list from the ESCO classification.
 *
 *   node scripts/build-esco-skills.mjs [cacheDir]
 *
 * Walks the public ESCO web service (no key) concept tree, keeps ONLY the English and German
 * preferred + alternative labels of every skill concept, and writes the compact
 * files consumed by `apps/desktop/src-tauri/src/documents/keywords/skills.rs`:
 *
 *   apps/desktop/src-tauri/src/documents/keywords/data/esco_skills_<lang>.tsv
 *
 * One `label<TAB>tier` row per label (lowercase, deduplicated, at most
 * MAX_WORDS words): tier `s` when the concept's ESCO reuse level is
 * "transversal" (a soft skill), `h` for everything else (a hard skill).
 * Occupations are never fetched. Three- and four-word labels of
 * occupation-specific concepts are dropped (an ad never states them, and they
 * dominate the byte count).
 *
 * Network is used HERE (regeneration, run by hand), never at cargo build time —
 * the app compiles the checked-in data in with `include_str!`. The curated tech
 * supplements are NOT generated: they live next to the data in `data/*.txt`.
 *
 * Source: ESCO v1 web service https://ec.europa.eu/esco/api (taxonomy + concept +
 * skill resources). Licence + attribution: see data/README.md.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const API = 'https://ec.europa.eu/esco/api/resource';
const MAX_WORDS = 4;
const SKILL_URI = /^http:\/\/data\.europa\.eu\/esco\/skill\/[0-9a-f-]{36}$/;
const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(here, '../apps/desktop/src-tauri/src/documents/keywords/data');
const cacheDir = resolve(process.argv[2] ?? join(outDir, '.cache'));
mkdirSync(cacheDir, { recursive: true });

const words = (s) => s.trim().split(/\s+/).filter(Boolean).length;
const reuse = (r) => (r._links?.hasReuseLevel ?? []).map((l) => l.uri ?? '').join(' ');

/** Reduce one ESCO skill record to the fields this list keeps. */
function reduce(r) {
  const labels = { en: [], de: [] };
  for (const lang of ['en', 'de']) {
    const pref = r.preferredLabel?.[lang];
    if (pref) labels[lang].push(pref);
    labels[lang].push(...(r.alternativeLabel?.[lang] ?? []));
  }
  return {
    transversal: /transversal/.test(reuse(r)),
    occSpecific: /occupation-specific/.test(reuse(r)),
    labels,
  };
}

/** GET with retry. The search endpoint caps at 200 hits, so the skill set is walked instead. */
async function get(path) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${API}/${path}&language=en`);
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${path}`);
      return await res.json();
    } catch (e) {
      if (attempt >= 5) throw e;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
}

/** Run `fn` over `items` with a small fixed concurrency. */
async function pool(items, fn, width = 8) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: width }, async () => {
      for (let item; (item = queue.shift()) !== undefined;) await fn(item);
    })
  );
}

// 1. Walk the concept tree from the top concepts down, collecting skill URIs.
const top = await get('taxonomy?uri=http://data.europa.eu/esco/concept-scheme/skills-hierarchy');
const seen = new Set();
const skillUris = new Set();
for (let level = (top._links.hasTopConcept ?? []).map((l) => l.uri); level.length;) {
  const next = [];
  await pool(level, async (uri) => {
    if (seen.has(uri)) return;
    seen.add(uri);
    // A few group concepts answer a persistent HTTP 500 upstream: skip them and say so.
    const c = await get(`concept?uri=${uri}`).catch(
      (e) => void console.warn(`skipped: ${e.message}`)
    );
    for (const n of c?._links?.narrowerConcept ?? []) next.push(n.uri);
    for (const n of c?._links?.narrowerSkill ?? []) if (SKILL_URI.test(n.uri)) skillUris.add(n.uri);
  });
  level = next;
}

// 2. Fetch each skill (cached so an interrupted run resumes).
const cacheFile = join(cacheDir, 'skills.ndjson');
const done = new Map();
if (existsSync(cacheFile)) {
  // Every append ends in a newline, so text after the last one is a record an interrupted run
  // half-wrote: drop it (it is re-fetched). Complete-but-malformed records still throw.
  let text = readFileSync(cacheFile, 'utf8');
  if (!text.endsWith('\n')) {
    text = text.slice(0, text.lastIndexOf('\n') + 1);
    writeFileSync(cacheFile, text);
  }
  for (const line of text.split('\n').filter(Boolean)) {
    const { uri, row } = JSON.parse(line);
    done.set(uri, row);
  }
}
// A skill that keeps answering HTTP 500 is skipped (re-running retries it; the cache keeps the rest).
let failed = 0;
await pool(
  [...skillUris].filter((u) => !done.has(u)),
  async (uri) => {
    const res = await get(`skill?uri=${uri}`).catch(
      (e) => void (failed++, console.warn(`skipped: ${e.message}`))
    );
    if (!res) return;
    const row = reduce(res);
    done.set(uri, row);
    appendFileSync(cacheFile, JSON.stringify({ uri, row }) + '\n');
  }
);
const rows = [...done.values()];

// 3. Reduce to one tier per label and write the two files.
for (const lang of ['en', 'de']) {
  const tier = new Map(); // label -> 's' | 'h' ('s' only if EVERY concept using it is transversal)
  for (const r of rows) {
    for (const raw of r.labels[lang]) {
      // "python (computer programming)" -> "python": the qualifier is ESCO disambiguation, not ad text.
      const label = raw
        .toLowerCase()
        .replace(/\s*\([^)]*\)/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      const n = words(label);
      if (!label || n > MAX_WORDS || (n > 2 && r.occSpecific)) continue;
      const t = r.transversal ? 's' : 'h';
      tier.set(label, tier.get(label) === 'h' || t === 'h' ? 'h' : 's');
    }
  }
  const body = [...tier].sort(([a], [b]) => a.localeCompare(b)).map(([l, t]) => `${l}\t${t}`);
  writeFileSync(join(outDir, `esco_skills_${lang}.tsv`), body.join('\n') + '\n');
  console.log(`${lang}: ${body.length} labels`);
}
console.log(
  `fetched ${rows.length} of ${skillUris.size} skill concepts (${failed} failed) on ${new Date().toISOString().slice(0, 10)}`
);
