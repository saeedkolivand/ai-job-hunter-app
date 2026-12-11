import type { RawDoc } from '@/lib/doc-record';

/**
 * The ids a job's résumé pick may name: the marked base résumés, or — when none is
 * marked — the default résumé, else the newest one (the backend's `default_document`
 * fallback). Mirrors the backend's base set (the one that refuses a pick outside it);
 * this only spares a doomed write.
 */
export function baseResumeIds(
  docs: readonly Pick<RawDoc, '_id' | 'isBase' | 'isDefault' | 'createdAt'>[]
) {
  const marked = docs.filter((d) => d.isBase);
  if (marked.length > 0) return new Set(marked.map((d) => d._id));
  const fallback =
    docs.find((d) => d.isDefault) ??
    docs.reduce<(typeof docs)[number] | undefined>(
      (best, d) => (!best || d.createdAt > best.createdAt ? d : best),
      undefined
    );
  return new Set(fallback ? [fallback._id] : []);
}
