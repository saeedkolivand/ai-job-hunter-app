import { useRef } from 'react';

import type { RawDoc } from '@/lib/doc-record';
import { useDocuments } from '@/services';

import { regenerateValues } from './lib/regenerate-values';
import type { TailorWizardState } from './lib/tailor-state';

/**
 * Regenerate keeps the run's base résumé. A run started in this mount is authoritative
 * (the saved generation may not have refreshed yet); on a cold mount the stored
 * generation's `baseResumeId` is.
 */
export function useRegenerateValues(storedBaseResumeId: string | undefined) {
  const docs = useDocuments();
  const startedWith = useRef<{ id: string | undefined } | null>(null);
  const known = new Set(((docs.data ?? []) as unknown as RawDoc[]).map((d) => d._id));
  return {
    /** Remember which library résumé a run started in this mount used. */
    noteRun: (values: TailorWizardState) => {
      startedWith.current = { id: values.resumeDocId };
    },
    forRegenerate: (values: TailorWizardState) =>
      regenerateValues(
        values,
        startedWith.current ? startedWith.current.id : storedBaseResumeId,
        known
      ),
  };
}
