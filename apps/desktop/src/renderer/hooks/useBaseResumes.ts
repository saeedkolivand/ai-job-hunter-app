import { baseResumeIds, scorableBaseResumeIds } from '@/lib/base-resumes';
import { toRawDocs } from '@/lib/doc-record';
import { useDocuments } from '@/services';

/** A base résumé as a role: its id and the title that names the role. */
export interface BaseResumeRole {
  id: string;
  title: string;
}

/** The library's base résumés (the base set: marked ones, else the default/newest) as roles; `canScore` is whether any has usable text, which a run needs. */
export function useBaseResumes(): { roles: BaseResumeRole[]; canScore: boolean } {
  const { data } = useDocuments();
  const docs = toRawDocs(data);
  const ids = baseResumeIds(docs);
  const roles = docs.filter((d) => ids.has(d._id)).map((d) => ({ id: d._id, title: d.title }));
  return { roles, canScore: scorableBaseResumeIds(docs).size > 0 };
}
