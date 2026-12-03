import { Eye, EyeOff } from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';

import type { CompanyOverview } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { Button, useNotification } from '@ajh/ui';

import { useSetStarred } from '@/services/use-discovery';

import { ExternalLink } from './ExternalLink';
import { ResearchSection } from './ResearchSection';

const dateFmt = (lang: string, ms: number) =>
  new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(ms);

function Applications({ items }: { items: CompanyOverview['applications'] }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  return (
    <ResearchSection
      title={t('companies.company.applications')}
      testId={TEST_IDS.companies.overviewApplications}
    >
      <ul className="space-y-1">
        {items.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-x-2">
            <Button
              variant="unstyled"
              className="text-left underline underline-offset-2 hover:text-foreground"
              aria-label={t('companies.company.openApplication', { title: a.title })}
              onClick={() =>
                void navigate({
                  to: '/applications/$id',
                  params: { id: a.id },
                  search: { from: 'applications' },
                })
              }
            >
              {a.title}
            </Button>
            <span className="text-xs text-foreground/55">
              {t(`applications.status.${a.status}` as 'applications.status.applied', {
                defaultValue: a.status,
              })}
              {' · '}
              {dateFmt(i18n.language, a.date)}
            </span>
          </li>
        ))}
      </ul>
    </ResearchSection>
  );
}

function Postings({ items }: { items: CompanyOverview['postings'] }) {
  const { t } = useTranslation();
  return (
    <ResearchSection
      title={t('companies.company.postings')}
      testId={TEST_IDS.companies.overviewPostings}
    >
      <ul className="space-y-1">
        {items.map((p) => (
          <li key={p.id}>
            <ExternalLink url={p.url}>{p.title}</ExternalLink>
            <span className="ml-1.5 text-xs text-foreground/55">
              {[p.location, p.board].filter(Boolean).join(' · ')}
            </span>
          </li>
        ))}
      </ul>
    </ResearchSection>
  );
}

function Outreach({ items }: { items: CompanyOverview['outreach'] }) {
  const { t } = useTranslation();
  return (
    <ResearchSection
      title={t('companies.company.outreach')}
      testId={TEST_IDS.companies.overviewOutreach}
    >
      <ul className="space-y-1">
        {items.map((o) => (
          <li key={o.id}>
            {o.name || t('companies.company.outreachNoRole')}
            <span className="ml-1.5 text-xs text-foreground/55">
              {[o.role, o.status].filter(Boolean).join(' · ')}
            </span>
            {o.jobUrl && (
              <span className="ml-1.5">
                <ExternalLink url={o.jobUrl}>{t('companies.company.postings')}</ExternalLink>
              </span>
            )}
          </li>
        ))}
      </ul>
    </ResearchSection>
  );
}

function Watched({ items }: { items: CompanyOverview['watched'] }) {
  const { t } = useTranslation();
  const notify = useNotification();
  const setStarred = useSetStarred();
  const toggle = async (w: CompanyOverview['watched'][number]) => {
    try {
      await setStarred.mutateAsync({ atsKind: w.atsKind, slug: w.slug, starred: !w.starred });
    } catch {
      notify.error({ message: t('companies.company.watchFailed') });
    }
  };
  return (
    <ResearchSection
      title={t('companies.company.watched')}
      testId={TEST_IDS.companies.overviewWatched}
    >
      <ul className="space-y-1">
        {items.map((w) => (
          <li key={`${w.atsKind}/${w.slug}`} className="flex items-center justify-between gap-2">
            <span>
              {w.atsKind} / {w.slug}
            </span>
            <Button
              size="sm"
              variant="ghost"
              aria-pressed={w.starred}
              disabled={setStarred.isPending}
              data-testid={TEST_IDS.companies.overviewWatchToggle}
              onClick={() => void toggle(w)}
            >
              {w.starred ? (
                <EyeOff size={12} aria-hidden="true" />
              ) : (
                <Eye size={12} aria-hidden="true" />
              )}
              {w.starred ? t('companies.company.unwatch') : t('companies.company.watch')}
            </Button>
          </li>
        ))}
      </ul>
    </ResearchSection>
  );
}

/** Applications, Jobs postings, outreach and watched boards of one company; empty ones are hidden. */
export function CompanyOverviewSections({ overview }: { overview: CompanyOverview }) {
  return (
    <>
      {overview.applications.length > 0 && <Applications items={overview.applications} />}
      {overview.postings.length > 0 && <Postings items={overview.postings} />}
      {overview.outreach.length > 0 && <Outreach items={overview.outreach} />}
      {overview.watched.length > 0 && <Watched items={overview.watched} />}
    </>
  );
}
