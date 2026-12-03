import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { Tabs } from '@ajh/ui';

import { PageShell } from '@/components/layout/PageShell';
import { useSavedCompanies } from '@/services';

import type { CompaniesTab } from '../constants';
import { useCompaniesSearchStore } from '../hooks/useCompaniesSearchStore';
import { SavedTab } from './SavedTab';
import { SearchTab } from './SearchTab';

const PANEL_ID = 'companies-panel';

/** `/companies`: nearby-company search and the saved company contacts. */
export function CompaniesPage() {
  const { t } = useTranslation();
  // Search state lives in a module-level store so it survives a visit to Saved or another route.
  const { tab, draft, submitted, setTab, patchDraft, setSubmitted } = useCompaniesSearchStore();
  const { data: saved } = useSavedCompanies();
  const savedCount = (saved ?? []).reduce((n, c) => n + c.contacts.length, 0);

  return (
    <PageShell title={t('companies.title')} subtitle={t('companies.subtitle')}>
      <div data-testid={TEST_IDS.companies.page} className="space-y-6">
        <div data-testid={TEST_IDS.companies.tabs}>
          <Tabs<CompaniesTab>
            ariaLabel={t('companies.tabsLabel')}
            idBase="companies-tab"
            size="md"
            value={tab}
            onChange={setTab}
            items={[
              { value: 'search', label: t('companies.tabSearch'), ariaControls: PANEL_ID },
              {
                value: 'saved',
                label:
                  savedCount > 0
                    ? t('companies.tabSavedCount', { count: savedCount })
                    : t('companies.tabSaved'),
                ariaControls: PANEL_ID,
              },
            ]}
          />
        </div>
        <div id={PANEL_ID} role="tabpanel" aria-labelledby={`companies-tab-${tab}`}>
          {tab === 'search' ? (
            <SearchTab
              draft={draft}
              onDraftChange={patchDraft}
              submitted={submitted}
              onSubmitted={setSubmitted}
            />
          ) : (
            <SavedTab />
          )}
        </div>
      </div>
    </PageShell>
  );
}
