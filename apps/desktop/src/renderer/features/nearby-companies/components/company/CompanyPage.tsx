import { ArrowLeft, Building2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';

import type { CompanyResearch } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { Button, EmptyState, ErrorState, RowSkeleton, useNotification } from '@ajh/ui';

import { ColdIntroModal, type ColdIntroRecipient } from '@/components/assistants';
import { PageShell } from '@/components/layout/PageShell';
import {
  useCompanyOverview,
  useCompanyResearch,
  useCompanyResearchRunning,
  useRunCompanyResearch,
  useSavedCompanies,
} from '@/services';

import { researchHints } from '../../lib/research';
import { CompanyContacts } from './CompanyContacts';
import { CompanyHeader } from './CompanyHeader';
import { CompanyOverviewSections } from './CompanyOverviewSections';
import { FitSection } from './ResearchBriefSections';
import { ResearchNotes } from './ResearchNotes';
import { ResearchProgress } from './ResearchProgress';
import {
  FactsSection,
  GithubSection,
  NewsSection,
  OpenRolesSection,
} from './ResearchSourceSections';
import { TranslatableBrief } from './TranslatableBrief';

function ResearchResult({ companyId, research }: { companyId: number; research: CompanyResearch }) {
  const hints = researchHints(research.warnings, research.brief !== null);
  return (
    <>
      <ResearchNotes hints={hints} />
      {research.brief && (
        <TranslatableBrief companyId={companyId} research={research} brief={research.brief} />
      )}
      {research.fit && <FitSection fit={research.fit} />}
      {research.openRoles && <OpenRolesSection openRoles={research.openRoles} />}
      {research.facts && <FactsSection facts={research.facts} />}
      <NewsSection news={research.news} />
      {research.github && <GithubSection github={research.github} />}
    </>
  );
}

/** `/companies/$companyId`: one saved company with its cached, on-demand research. */
export function CompanyPage({ companyId }: { companyId: number }) {
  // A non-numeric URL segment must not reach IPC.
  return Number.isInteger(companyId) ? <CompanyDetail companyId={companyId} /> : <NotFound />;
}

function NotFound() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <PageShell
      title={t('companies.company.title')}
      actions={<BackButton onBack={() => void navigate({ to: '/companies' })} />}
    >
      <EmptyState
        icon={Building2}
        title={t('companies.company.notFoundTitle')}
        description={t('companies.company.notFoundDescription')}
      />
    </PageShell>
  );
}

function BackButton({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation();
  return (
    <Button variant="ghost" size="sm" onClick={onBack} data-testid={TEST_IDS.companies.companyBack}>
      <ArrowLeft size={12} aria-hidden="true" />
      {t('companies.company.back')}
    </Button>
  );
}

function CompanyDetail({ companyId }: { companyId: number }) {
  const { t } = useTranslation();
  const notify = useNotification();
  const navigate = useNavigate();
  const saved = useSavedCompanies();
  const entry = saved.data?.find((s) => s.company.id === companyId);
  const overview = useCompanyOverview(entry?.company.name ?? '', !!entry);
  const research = useCompanyResearch(companyId, !!entry);
  const run = useRunCompanyResearch(companyId);
  const running = useCompanyResearchRunning(companyId);
  const [cold, setCold] = useState<ColdIntroRecipient | null>(null);
  const back = <BackButton onBack={() => void navigate({ to: '/companies' })} />;

  const startResearch = async () => {
    try {
      await run.mutateAsync(undefined);
    } catch {
      notify.error({ message: t('companies.company.runFailed') });
    }
  };

  if (saved.isLoading) {
    return (
      <PageShell title={t('companies.company.title')} actions={back}>
        <div role="status" aria-label={t('companies.searching')} className="space-y-2">
          <RowSkeleton />
          <RowSkeleton />
        </div>
      </PageShell>
    );
  }
  if (saved.isError) {
    return (
      <PageShell title={t('companies.company.title')} actions={back}>
        <ErrorState
          title={t('companies.errorTitle')}
          description={t('companies.saved.loadFailed')}
          onRetry={() => void saved.refetch()}
        />
      </PageShell>
    );
  }
  if (!entry) {
    return (
      <PageShell title={t('companies.company.title')} actions={back}>
        <EmptyState
          icon={Building2}
          title={t('companies.company.notFoundTitle')}
          description={t('companies.company.notFoundDescription')}
        />
      </PageShell>
    );
  }

  const { company, contacts } = entry;
  return (
    <PageShell title={company.name} actions={back}>
      <div data-testid={TEST_IDS.companies.companyPage} className="space-y-4">
        <CompanyHeader
          company={company}
          fetchedAt={research.data?.fetchedAt ?? null}
          running={running}
          ready={research.isSuccess}
          onResearch={() => void startResearch()}
        />
        {running && <ResearchProgress companyId={companyId} />}
        {research.isError && (
          <ErrorState
            title={t('companies.errorTitle')}
            description={t('companies.company.loadFailed')}
            onRetry={() => void research.refetch()}
          />
        )}
        {!running && research.isSuccess && research.data === null && (
          <p data-testid={TEST_IDS.companies.researchIdle} className="text-sm text-foreground/65">
            {t('companies.company.idle')}
          </p>
        )}
        {research.data && <ResearchResult companyId={companyId} research={research.data} />}
        {overview.data && <CompanyOverviewSections overview={overview.data} onOpenCold={setCold} />}
        {overview.isError && !overview.data && (
          <ErrorState
            title={t('companies.errorTitle')}
            description={t('companies.company.loadFailed')}
            onRetry={() => void overview.refetch()}
          />
        )}
        <CompanyContacts contacts={contacts} onDraftCold={setCold} />
        {cold && (
          <ColdIntroModal
            // A different recipient is a different draft: remount instead of resetting state.
            key={cold.email}
            company={{ id: company.id, name: company.name }}
            recipient={cold}
            onClose={() => setCold(null)}
          />
        )}
      </div>
    </PageShell>
  );
}
