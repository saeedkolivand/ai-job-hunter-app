import { type FormEvent, useState } from 'react';

import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { Button, Input } from '@ajh/ui';

import { useWebsiteSuggestions } from '@/services';

import { parseWebsiteInput } from '../../lib/website';
import { ResearchSection } from './ResearchSection';

interface Props {
  name: string;
  /** Called with the CONFIRMED website; `busy` disables every confirm button meanwhile. */
  onConfirm: (website: string) => void;
  busy: boolean;
}

/**
 * Website picker for a company without one. Suggestions only load after the click: they send the
 * company name to Wikidata. A hand-typed address is validated (http/https) before it is offered.
 */
export function WebsiteSuggest({ name, onConfirm, busy }: Props) {
  const { t } = useTranslation();
  const [asked, setAsked] = useState(false);
  const [manual, setManual] = useState('');
  const [invalid, setInvalid] = useState(false);
  const suggestions = useWebsiteSuggestions(name, asked);
  const items = suggestions.data?.suggestions ?? [];
  const warnings = suggestions.data?.warnings ?? [];
  const ambiguous = warnings.some((w) => w.code === 'ambiguousMatch');
  // A failed lookup still resolves, with a source warning and no suggestions.
  const lookupFailed = suggestions.isError || warnings.some((w) => w.code !== 'ambiguousMatch');

  const submitManual = (e: FormEvent) => {
    e.preventDefault();
    const site = parseWebsiteInput(manual);
    setInvalid(!site);
    if (site) onConfirm(site);
  };

  return (
    <ResearchSection
      title={t('companies.company.suggestTitle')}
      testId={TEST_IDS.companies.websiteSuggest}
    >
      <p className="text-xs text-foreground/65">{t('companies.company.notSavedYet')}</p>
      {!asked && (
        <>
          <p className="text-xs text-foreground/65">{t('companies.company.suggestPrivacy')}</p>
          <Button size="sm" onClick={() => setAsked(true)}>
            {t('companies.company.suggest')}
          </Button>
        </>
      )}
      {asked && suggestions.isFetching && (
        <p role="status" className="text-xs text-foreground/65">
          {t('companies.company.suggesting')}
        </p>
      )}
      {asked && lookupFailed && !suggestions.isFetching && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-xs text-foreground/65">
            {t('companies.company.suggestFailed')}
          </p>
          <Button size="sm" variant="ghost" onClick={() => void suggestions.refetch()}>
            {t('companies.company.suggestRetry')}
          </Button>
        </div>
      )}
      {asked && suggestions.isSuccess && !lookupFailed && items.length === 0 && (
        <p className="text-xs text-foreground/65">
          {ambiguous ? t('companies.company.suggestAmbiguous') : t('companies.company.suggestNone')}
        </p>
      )}
      <ul className="space-y-1">
        {items.map((s) => (
          <li
            key={s.url}
            data-testid={TEST_IDS.companies.websiteSuggestion}
            className="flex flex-wrap items-center justify-between gap-2"
          >
            <span>
              {s.url}
              <span className="ml-1.5 text-xs text-foreground/55">
                {s.source === 'applyUrl'
                  ? t('companies.company.sourceApplyUrl')
                  : t('companies.company.sourceWikidata')}
              </span>
            </span>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              aria-label={`${t('companies.company.useWebsite')}: ${s.url}`}
              onClick={() => onConfirm(s.url)}
            >
              {t('companies.company.useWebsite')}
            </Button>
          </li>
        ))}
      </ul>
      <form onSubmit={submitManual} className="flex flex-wrap items-start gap-2" noValidate>
        <div className="min-w-48 flex-1">
          <Input
            value={manual}
            onChange={(e) => {
              setManual(e.target.value);
              setInvalid(false);
            }}
            placeholder="https://"
            inputMode="url"
            aria-label={t('companies.company.websiteLabel')}
            aria-invalid={invalid}
            aria-describedby={invalid ? 'website-invalid' : undefined}
            data-testid={TEST_IDS.companies.websiteManualInput}
          />
          {invalid && (
            <p
              id="website-invalid"
              role="alert"
              data-testid={TEST_IDS.companies.websiteInvalid}
              className="mt-1 text-xs text-red-400"
            >
              {t('companies.company.websiteInvalid')}
            </p>
          )}
        </div>
        <Button
          type="submit"
          size="sm"
          disabled={busy || !manual.trim()}
          data-testid={TEST_IDS.companies.websiteManualUse}
        >
          {t('companies.company.websiteUse')}
        </Button>
      </form>
    </ResearchSection>
  );
}
