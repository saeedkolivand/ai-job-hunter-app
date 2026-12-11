import { Controller, useFormContext } from 'react-hook-form';

import { useTranslation } from '@ajh/translations';
import { useNotification } from '@ajh/ui';

import { ResumeInputCard } from '@/components/resume/ResumeInputCard';
import { baseResumeIds } from '@/lib/base-resumes';
import type { RawDoc } from '@/lib/doc-record';
import { useDocuments, useSetJobResumePick } from '@/services';

import type { TailorWizardState } from '../../lib/tailor-state';

/**
 * Resume input step — the resume text is the only gated field of the wizard. For a job
 * with a URL, a saved résumé the user picks here also becomes the job's sticky pick (when
 * it is a base résumé — the backend refuses any other).
 */
export function StepResume({ jobUrl }: { jobUrl?: string }) {
  const { t } = useTranslation();
  const notify = useNotification();
  const docs = useDocuments();
  const setPick = useSetJobResumePick();
  const rememberPick = (id: string) => {
    const url = jobUrl?.trim();
    if (!url) return;
    if (!baseResumeIds((docs.data ?? []) as unknown as RawDoc[]).has(id)) return;
    setPick
      .mutateAsync({ jobUrl: url, resumeId: id })
      .catch(() => notify.error({ message: t('autopilot.apply.wizard.resume.pickError') }));
  };
  const { control, setValue, getValues } = useFormContext<TailorWizardState>();

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-foreground/70">
          {t('autopilot.apply.wizard.resume.title')}
        </p>
        <p className="mt-0.5 text-xs text-foreground/35">
          {t('autopilot.apply.wizard.resume.subtitle')}
        </p>
      </div>

      <Controller
        control={control}
        name="resume"
        render={({ field, fieldState }) => (
          <div className="space-y-1.5">
            <ResumeInputCard
              value={field.value}
              onChange={field.onChange}
              // Re-seeds ResumeInputCard's local selection on every mount —
              // this step unmounts/remounts as the wizard steps change, and
              // without this the card would forget the form already has a
              // `resumeDocId` and fail to clear it on a post-remount edit.
              docId={getValues('resumeDocId') ?? null}
              onPickSaved={rememberPick}
              // Not a user-visible field (no Controller/gate of its own) —
              // just rides along so a doc-backed, unedited résumé can send
              // `resumeId` on the pipeline run instead of the free text.
              onDocIdChange={(id) =>
                setValue('resumeDocId', id ?? undefined, { shouldDirty: false })
              }
            />
            {fieldState.error?.message && (
              <p className="text-[10px] text-red-400/80">{t(fieldState.error.message)}</p>
            )}
          </div>
        )}
      />
    </div>
  );
}
