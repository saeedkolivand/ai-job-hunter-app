import { useState } from 'react';

import type { CompanyResearch, ResearchBrief } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { Button } from '@ajh/ui';

import { useTranslatedBrief } from '@/services';

import { BriefSection, HooksSection } from './ResearchBriefSections';

const primary = (lang: string) => lang.split('-')[0]?.toLowerCase() ?? '';

/**
 * Brief + hooks, with a "Translate to <app language>" button when the site's language differs.
 * The translation is cached in memory by the query (not stored); "Show original" switches back.
 */
export function TranslatableBrief({
  companyId,
  research,
  brief,
}: {
  companyId: number;
  research: CompanyResearch;
  brief: ResearchBrief;
}) {
  const { t, i18n } = useTranslation();
  const [wanted, setWanted] = useState(false);
  const appLang = primary(i18n.language);
  const siteLang = primary(research.siteLanguage ?? '');
  const differs = siteLang !== '' && appLang !== '' && siteLang !== appLang;
  const translated = useTranslatedBrief(
    companyId,
    research.aiFetchedAt ?? research.fetchedAt,
    appLang,
    wanted && differs
  );
  const showing = wanted && translated.data ? translated.data : brief;
  const language = new Intl.DisplayNames([i18n.language], { type: 'language' }).of(appLang);

  return (
    <>
      {differs && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            loading={wanted && translated.isFetching}
            disabled={wanted && translated.isFetching}
            onClick={() => (translated.isError ? void translated.refetch() : setWanted(!wanted))}
            data-testid={TEST_IDS.companies.briefTranslate}
          >
            {translated.isFetching
              ? t('companies.company.translatingBrief')
              : wanted && translated.data
                ? t('companies.company.showOriginalBrief')
                : t('companies.company.translateBrief', { language: language ?? appLang })}
          </Button>
          {wanted && translated.isError && (
            <p
              role="alert"
              className="text-xs text-red-400"
              data-testid={TEST_IDS.companies.briefTranslateError}
            >
              {t('companies.company.translateFailed', {
                reason:
                  translated.error instanceof Error
                    ? translated.error.message
                    : String(translated.error),
              })}
            </p>
          )}
        </div>
      )}
      <BriefSection brief={showing} />
      <HooksSection brief={showing} />
    </>
  );
}
