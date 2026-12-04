import { ArrowLeft, Building2 } from 'lucide-react';
import { useEffect } from 'react';
import { useNavigate } from '@tanstack/react-router';

import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { Button, ErrorState, RowSkeleton, useNotification } from '@ajh/ui';

import { PageShell } from '@/components/layout/PageShell';
import { useCompanyOverview, useCreateSavedCompany } from '@/services';

import { CompanyOverviewSections } from './CompanyOverviewSections';
import { WebsiteSuggest } from './WebsiteSuggest';

/**
 * `/companies/name/$name`: any company the app knows by name. A saved one redirects to its page;
 * otherwise the overview plus a website picker that saves it and starts the research.
 */
export function CompanyNamePage({ name }: { name: string }) {
  const { t } = useTranslation();
  const notify = useNotification();
  const navigate = useNavigate();
  const overview = useCompanyOverview(name);
  const create = useCreateSavedCompany(() =>
    notify.error({ message: t('companies.company.researchStartFailed') })
  );
  const savedId = overview.data?.savedCompanyId;
  // Creating invalidates the overview, so `savedId` appears mid-flow: the create callback navigates then.
  const creating = create.isPending || create.isSuccess;

  useEffect(() => {
    if (savedId !== undefined && !creating) {
      void navigate({
        to: '/companies/$companyId',
        params: { companyId: String(savedId) },
        replace: true,
      });
    }
  }, [savedId, creating, navigate]);

  // The research starts inside the create mutation (service), so it survives leaving this page.
  const confirm = (website: string) =>
    create.mutate(
      { name: overview.data?.displayName ?? name, website },
      {
        onSuccess: (id) =>
          void navigate({ to: '/companies/$companyId', params: { companyId: String(id) } }),
        onError: () => notify.error({ message: t('companies.company.createFailed') }),
      }
    );

  const back = (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => void navigate({ to: '/companies' })}
      data-testid={TEST_IDS.companies.companyBack}
    >
      <ArrowLeft size={12} aria-hidden="true" />
      {t('companies.company.back')}
    </Button>
  );

  return (
    <PageShell title={overview.data?.displayName || name} actions={back}>
      {overview.isLoading && (
        <div role="status" aria-label={t('companies.searching')} className="space-y-2">
          <RowSkeleton />
          <RowSkeleton />
        </div>
      )}
      {overview.isError && (
        <ErrorState
          title={t('companies.errorTitle')}
          description={t('companies.company.loadFailed')}
          onRetry={() => void overview.refetch()}
        />
      )}
      {overview.data && savedId === undefined && (
        <div data-testid={TEST_IDS.companies.companyPage} className="space-y-4">
          <p className="flex items-center gap-2 text-sm text-foreground/65">
            <Building2 size={14} aria-hidden="true" />
            {overview.data.displayName}
          </p>
          <CompanyOverviewSections overview={overview.data} />
          <WebsiteSuggest name={overview.data.displayName} busy={creating} onConfirm={confirm} />
        </div>
      )}
    </PageShell>
  );
}
