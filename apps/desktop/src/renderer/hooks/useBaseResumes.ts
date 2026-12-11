import { baseResumeIds } from '@/lib/base-resumes';
import { toRawDocs } from '@/lib/doc-record';
import { useDocuments } from '@/services';

/** A base résumé as a role: its id and the title that names the role. */
export interface BaseResumeRole {
  id: string;
  title: string;
}

/** The library's base résumés (the base set: marked ones, else the default/newest) as roles. */
export function useBaseResumes(): { roles: BaseResumeRole[]; hasDocuments: boolean } {
  const { data } = useDocuments();
  const docs = toRawDocs(data);
  const ids = baseResumeIds(docs);
  const roles = docs.filter((d) => ids.has(d._id)).map((d) => ({ id: d._id, title: d.title }));
  return { roles, hasDocuments: docs.length > 0 };
}
