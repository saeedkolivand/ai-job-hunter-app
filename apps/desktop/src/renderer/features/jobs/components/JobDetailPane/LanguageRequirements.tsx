import { useTranslation } from '@ajh/translations';
import { Tag } from '@ajh/ui';

import type { Posting } from '@/features/jobs/types';
import { useLanguageNames } from '@/hooks/use-language-names';

/**
 * Detected spoken-language requirements (#1682) with their source — the posting
 * text (phrase detector) or the AI analysis — so a wrong call can be spotted.
 * Renders nothing when none were found.
 */
export function LanguageRequirements({ languages }: Pick<Posting, 'languages'>) {
  const { t } = useTranslation();
  const { name } = useLanguageNames();
  if (!languages || languages.items.length === 0) return null;

  return (
    <section aria-labelledby="job-language-requirements" className="mb-4">
      <h3
        id="job-language-requirements"
        className="mb-2 text-fine-print uppercase tracking-wider text-muted-foreground"
      >
        {t('jobs.languageReq.title')}
      </h3>
      <ul className="mb-1.5 flex flex-wrap gap-2">
        {languages.items.map((item) => (
          <li key={item.language} className="flex items-center gap-1.5 text-caption">
            <span className="text-foreground/90">{name(item.language)}</span>
            {item.level && (
              <span className="text-foreground/60">
                {t('jobs.languageReq.level', { level: item.level })}
              </span>
            )}
            <Tag color={item.requirement === 'required' ? 'warning' : 'blue'}>
              {t(
                item.requirement === 'required'
                  ? 'jobs.languageReq.required'
                  : 'jobs.languageReq.niceToHave'
              )}
            </Tag>
          </li>
        ))}
      </ul>
      <p className="text-[11px] text-foreground/50">
        {t(
          languages.source === 'ai'
            ? 'jobs.languageReq.sourceAi'
            : 'jobs.languageReq.sourceDetector'
        )}
      </p>
    </section>
  );
}
