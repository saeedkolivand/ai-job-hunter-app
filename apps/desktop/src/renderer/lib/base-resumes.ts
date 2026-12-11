import type { RawDoc } from '@/lib/doc-record';

/**
 * The ids a job's résumé pick may name: the marked base résumés, or — when none is
 * marked — the default résumé alone. Mirrors the backend's base set (the one that refuses
 * a pick outside it); this only spares a doomed write.
 */
export function baseResumeIds(docs: readonly Pick<RawDoc, '_id' | 'isBase' | 'isDefault'>[]) {
  const marked = docs.filter((d) => d.isBase);
  return new Set((marked.length > 0 ? marked : docs.filter((d) => d.isDefault)).map((d) => d._id));
}
