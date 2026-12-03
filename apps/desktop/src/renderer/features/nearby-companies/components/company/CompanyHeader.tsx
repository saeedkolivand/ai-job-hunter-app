import { Globe, RefreshCw, Search } from 'lucide-react';

import type { CompanyRecord } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { Button } from '@ajh/ui';

import { safeHttpUrl } from '@/lib/safe-http-url';
import { useOpenExternal } from '@/services';

interface Props {
  company: CompanyRecord;
  /** Epoch ms of the cached research, `null` when never researched. */
  fetchedAt: number | null;
  running: boolean;
  /** False until the cached research has loaded: no Research while we cannot tell if one exists. */
  ready: boolean;
  onResearch: () => void;
}

/** Name, website, address and the Research / Refresh action with the fetched date. */
export function CompanyHeader({ company, fetchedAt, running, ready, onResearch }: Props) {
  const { t, i18n } = useTranslation();
  const openExternal = useOpenExternal();
  const website = safeHttpUrl(company.website);
  const refresh = fetchedAt !== null;

  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 space-y-1">
        {company.address && <p className="text-xs text-foreground/55">{company.address}</p>}
        {website ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => openExternal.mutate(website)}
            aria-label={`${t('companies.openWebsite')}: ${company.name}`}
          >
            <Globe size={12} aria-hidden="true" />
            {website}
          </Button>
        ) : (
          <p
            data-testid={TEST_IDS.companies.researchNoWebsite}
            className="text-xs text-foreground/65"
          >
            {t('companies.company.noWebsite')}
          </p>
        )}
      </div>
      <div className="flex flex-col items-end gap-1">
        <Button
          size="sm"
          data-testid={TEST_IDS.companies.researchRun}
          disabled={!website || running || !ready}
          loading={running}
          onClick={onResearch}
        >
          {refresh ? (
            <RefreshCw size={12} aria-hidden="true" />
          ) : (
            <Search size={12} aria-hidden="true" />
          )}
          {refresh ? t('companies.company.refresh') : t('companies.company.research')}
        </Button>
        {refresh && (
          <p className="text-[11px] text-foreground/55">
            {t('companies.company.fetched', {
              date: new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' }).format(
                fetchedAt
              ),
            })}
          </p>
        )}
      </div>
    </div>
  );
}
