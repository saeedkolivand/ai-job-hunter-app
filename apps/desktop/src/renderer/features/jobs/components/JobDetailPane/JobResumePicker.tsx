import { useTranslation } from '@ajh/translations';
import { Dropdown, useNotification } from '@ajh/ui';

import { useRowMatchScore } from '@/features/jobs/providers';
import { useClearJobResumePick, useSetJobResumePick } from '@/services';

/** Dropdown value for "no sticky pick — let the best score decide". */
export const AUTO_PICK = '__auto__';

/**
 * Which base résumé stands for this job. Lists every base résumé with its score;
 * choosing one sticks it for the job's URL, "Best fit (automatic)" clears it. Renders
 * nothing until the job is scored, and when there is only one base résumé (no choice).
 */
export function JobResumePicker({ jobId, jobUrl }: { jobId: string; jobUrl: string }) {
  const { t } = useTranslation();
  const notify = useNotification();
  const { bestFit } = useRowMatchScore(jobId, jobUrl);
  const setPick = useSetJobResumePick(jobUrl);
  const clearPick = useClearJobResumePick(jobUrl);

  if (!bestFit || bestFit.perResume.length < 2 || !jobUrl) return null;

  const options = [
    {
      value: AUTO_PICK,
      label: t('jobs.resumePick.auto'),
      meta: bestFit.picked ? undefined : t('jobs.resumePick.current'),
    },
    ...bestFit.perResume.map((r) => ({
      value: r.resumeId,
      label: r.resumeTitle,
      meta: String(r.score),
    })),
  ];

  const onChange = (value: string) => {
    const done =
      value === AUTO_PICK
        ? clearPick.mutateAsync(jobUrl)
        : setPick.mutateAsync({ jobUrl, resumeId: value });
    done.catch(() => notify.error({ message: t('jobs.resumePick.error') }));
  };

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <span className="text-fine-print text-foreground/70">{t('jobs.resumePick.label')}</span>
      <Dropdown
        size="sm"
        aria-label={t('jobs.resumePick.label')}
        options={options}
        value={bestFit.picked ? bestFit.resumeId : AUTO_PICK}
        onChange={onChange}
        disabled={setPick.isPending || clearPick.isPending}
      />
    </div>
  );
}
