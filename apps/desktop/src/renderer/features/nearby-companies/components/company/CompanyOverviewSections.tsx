import { Eye, EyeOff } from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';

import type { CompanyOverview } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { Button, useNotification } from '@ajh/ui';

import type { ColdIntroRecipient } from '@/components/assistants';
import { useAllReferrals } from '@/services';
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

function Outreach({
  items,
  onOpenCold,
}: {
  items: CompanyOverview['outreach'];
  onOpenCold?: (r: ColdIntroRecipient) => void;
}) {
  const { t } = useTranslation();
  const notify = useNotification();
  const referrals = useAllReferrals();
  // A cold intro reopens in its modal; the recipient email is the row's recipientEmail.
  const reopen = (id: string) => {
    const r = referrals.data?.find((x) => x.id === id);
    if (!r) {
      notify.error({ message: t('companies.company.coldLoadFailed') });
      return;
    }
    onOpenCold?.({ name: r.personName, role: r.personRole ?? '', email: r.recipientEmail });
  };
  return (
    <ResearchSection
      title={t('companies.company.outreach')}
      testId={TEST_IDS.companies.overviewOutreach}
    >
      <ul className="space-y-1">
        {items.map((o) => {
          const label = o.name || o.recipientEmail || t('companies.company.outreachNoRole');
          return (
            <li key={o.id}>
              {o.purpose === 'cold_intro' && onOpenCold ? (
                <Button
                  variant="unstyled"
                  className="text-left underline underline-offset-2 hover:text-foreground"
                  aria-label={t('companies.company.openColdIntro', {
                    name: o.name || o.recipientEmail || t('companies.company.coldGeneric'),
                  })}
                  disabled={referrals.isPending}
                  onClick={() => reopen(o.id)}
                >
                  {label}
                </Button>
              ) : (
                label
              )}
              <span className="ml-1.5 text-xs text-foreground/55">
                {[o.role, o.status && t(`autopilot.referral.status.${o.status}`)]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
              {o.jobUrl && (
                <span className="ml-1.5">
                  <ExternalLink url={o.jobUrl}>{t('companies.company.postings')}</ExternalLink>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {referrals.isError && onOpenCold && (
        <p role="alert" className="mt-1 text-xs text-red-300/80">
          {t('companies.company.coldLoadFailed')}{' '}
          <Button variant="unstyled" className="underline" onClick={() => void referrals.refetch()}>
            {t('companies.company.suggestRetry')}
          </Button>
        </p>
      )}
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
export function CompanyOverviewSections({
  overview,
  onOpenCold,
}: {
  overview: CompanyOverview;
  /** Only a saved company can draft a cold email; without it the rows stay plain text. */
  onOpenCold?: (r: ColdIntroRecipient) => void;
}) {
  return (
    <>
      {overview.applications.length > 0 && <Applications items={overview.applications} />}
      {overview.postings.length > 0 && <Postings items={overview.postings} />}
      {overview.outreach.length > 0 && (
        <Outreach items={overview.outreach} onOpenCold={onOpenCold} />
      )}
      {overview.watched.length > 0 && <Watched items={overview.watched} />}
    </>
  );
}
