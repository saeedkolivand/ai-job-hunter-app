import { useTranslation } from '@ajh/translations';
import { cn, SegmentedControl } from '@ajh/ui';

import { usePreferencesStore } from '@/store/preferences-store';

type LengthKey = 'default' | '1' | '2';

/**
 * Remembered résumé length (page target). Reads/writes the preferences store
 * directly — AI Generate, the tailor run and the trim panel all read the same
 * value. "Market default" stores `undefined`, so the export market decides.
 */
export function ResumeLengthPicker({ className }: { className?: string }) {
  const { t } = useTranslation();
  const pageTarget = usePreferencesStore((s) => s.pageTarget);
  const setPageTarget = usePreferencesStore((s) => s.setPageTarget);

  const options: { value: LengthKey; label: string }[] = [
    { value: 'default', label: t('aiGenerate.resumeLengthDefault') },
    { value: '1', label: t('aiGenerate.resumeLength_1') },
    { value: '2', label: t('aiGenerate.resumeLength_2') },
  ];
  const current: LengthKey = pageTarget === 1 ? '1' : pageTarget === 2 ? '2' : 'default';

  return (
    <div className={cn('space-y-2', className)}>
      <div className="text-xs font-medium text-foreground/55">{t('aiGenerate.resumeLength')}</div>
      <SegmentedControl<LengthKey>
        ariaLabel={t('aiGenerate.resumeLength')}
        value={current}
        options={options}
        onChange={(k) => setPageTarget(k === '1' ? 1 : k === '2' ? 2 : undefined)}
      />
      <p className="text-[10px] text-foreground/35">{t('aiGenerate.resumeLengthHint')}</p>
    </div>
  );
}
