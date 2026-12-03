import { ArrowLeft, Building2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';

import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { Button, ErrorState, RowSkeleton, useNotification } from '@ajh/ui';

import { PageShell } from '@/components/layout/PageShell';
import { useCompanyOverview, useCreateSavedCompany, useRunCompanyResearch } from '@/services';

import { CompanyOverviewSections } from './CompanyOverviewSections';
import { WebsiteSuggest } from './WebsiteSuggest';

/**
 * Starts the research of a just-created company, then leaves for its page. The run is a
 * hook-level mutation, so it keeps going after this page unmounts.
 */
function StartAndOpen({ companyId }: { companyId: number }) {
  const { t } = useTranslation();
  const notify = useNotification();
  const navigate = useNavigate();
  const run = useRunCompanyResearch(companyId);
  const { mutateAsync } = run;
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    mutateAsync(undefined).catch(() => notify.error({ message: t('companies.company.runFailed') }));
    void navigate({ to: '/companies/$companyId', params: { companyId: String(companyId) } });
  }, [companyId, mutateAsync, navigate, notify, t]);
  return null;
}

/**
 * `/companies/name/$name`: any company the app knows by name. A saved one redirects to its page;
 * otherwise the overview plus a website picker that saves it and starts the research.
 */
export function CompanyNamePage({ name }: { name: string }) {
  const { t } = useTranslation();
  const notify = useNotification();
  const navigate = useNavigate();
  const overview = useCompanyOverview(name);
  const create = useCreateSavedCompany();
  const [createdId, setCreatedId] = useState<number | null>(null);
  const savedId = overview.data?.savedCompanyId;
  // Creating invalidates the overview, so `savedId` appears mid-flow: the kickoff navigates then.
  const creating = create.isPending || create.isSuccess || createdId !== null;

  useEffect(() => {
    if (savedId !== undefined && !creating) {
      void navigate({
        to: '/companies/$companyId',
        params: { companyId: String(savedId) },
        replace: true,
      });
    }
  }, [savedId, creating, navigate]);

  const confirm = async (website: string) => {
    try {
      setCreatedId(await create.mutateAsync({ name: overview.data?.displayName ?? name, website }));
    } catch {
      notify.error({ message: t('companies.company.createFailed') });
    }
  };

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
          <WebsiteSuggest
            name={overview.data.displayName}
            busy={creating}
            onConfirm={(w) => void confirm(w)}
          />
        </div>
      )}
      {createdId !== null && <StartAndOpen companyId={createdId} />}
    </PageShell>
  );
}
