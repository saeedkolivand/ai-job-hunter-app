import { Eye, EyeOff } from 'lucide-react';

import type {
  ResearchFacts,
  ResearchGithubOrg,
  ResearchNewsItem,
  ResearchOpenRoles,
} from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { Button, useNotification } from '@ajh/ui';

import { useSetStarred, useWatchedCompanies } from '@/services/use-discovery';

import { formatCount } from '../../lib/research';
import { ExternalLink } from './ExternalLink';
import { ResearchSection } from './ResearchSection';

/** Open roles of the job board found on the company's site, with Watch (the discovery star). */
export function OpenRolesSection({ openRoles }: { openRoles: ResearchOpenRoles }) {
  const { t } = useTranslation();
  const notify = useNotification();
  const watchedQuery = useWatchedCompanies();
  const watched = watchedQuery.data;
  const setStarred = useSetStarred();
  const isWatched = !!watched?.some(
    (w) => w.atsKind === openRoles.ats && w.slug === openRoles.slug
  );

  const toggle = async () => {
    try {
      await setStarred.mutateAsync({
        atsKind: openRoles.ats,
        slug: openRoles.slug,
        starred: !isWatched,
      });
    } catch {
      notify.error({ message: t('companies.company.watchFailed') });
    }
  };

  return (
    <ResearchSection
      title={t('companies.company.openRoles')}
      testId={TEST_IDS.companies.researchRoles}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-foreground/55">
          {t('companies.company.rolesTotal', { count: openRoles.total })}
        </p>
        <Button
          size="sm"
          variant="ghost"
          aria-pressed={isWatched}
          disabled={setStarred.isPending || !watched}
          data-testid={TEST_IDS.companies.researchWatch}
          onClick={() => void toggle()}
        >
          {isWatched ? (
            <EyeOff size={12} aria-hidden="true" />
          ) : (
            <Eye size={12} aria-hidden="true" />
          )}
          {isWatched ? t('companies.company.unwatch') : t('companies.company.watch')}
        </Button>
      </div>
      {watchedQuery.isError && (
        <p role="alert" className="flex items-center gap-2 text-xs text-foreground/65">
          {t('companies.company.watchLoadFailed')}
          <Button size="sm" variant="ghost" onClick={() => void watchedQuery.refetch()}>
            {t('companies.company.watchRetry')}
          </Button>
        </p>
      )}
      <ul className="space-y-1">
        {openRoles.roles.map((role) => (
          <li key={role.url}>
            <ExternalLink url={role.url}>{role.title}</ExternalLink>
            {role.location && (
              <span className="ml-1.5 text-xs text-foreground/55">{role.location}</span>
            )}
          </li>
        ))}
      </ul>
    </ResearchSection>
  );
}

/** Wikidata facts; only the fields the item has. */
export function FactsSection({ facts }: { facts: ResearchFacts }) {
  const { t, i18n } = useTranslation();
  const rows: [string, string][] = [];
  if (facts.foundedYear !== null)
    rows.push([t('companies.company.founded'), String(facts.foundedYear)]);
  if (facts.employees !== null)
    rows.push([t('companies.company.employees'), formatCount(facts.employees, i18n.language)]);
  if (facts.industries.length > 0)
    rows.push([t('companies.company.industries'), facts.industries.join(', ')]);
  if (facts.parent) rows.push([t('companies.company.parent'), facts.parent]);
  if (rows.length === 0) return null;
  return (
    <ResearchSection title={t('companies.company.facts')} testId={TEST_IDS.companies.researchFacts}>
      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-foreground/55">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <ExternalLink url={facts.wikidataUrl} className="text-xs text-foreground/55">
        {t('companies.company.wikidata')}
      </ExternalLink>
    </ResearchSection>
  );
}

/** Recent news (GDELT). */
export function NewsSection({ news }: { news: ResearchNewsItem[] }) {
  const { t } = useTranslation();
  if (news.length === 0) return null;
  return (
    <ResearchSection title={t('companies.company.news')} testId={TEST_IDS.companies.researchNews}>
      <ul className="space-y-1">
        {news.map((item) => (
          <li key={item.url}>
            <ExternalLink url={item.url}>{item.title}</ExternalLink>
            <span className="ml-1.5 text-xs text-foreground/55">
              {[item.domain, item.date].filter(Boolean).join(' · ')}
            </span>
          </li>
        ))}
      </ul>
    </ResearchSection>
  );
}

/** The GitHub organisation linked from the company's own site. */
export function GithubSection({ github }: { github: ResearchGithubOrg }) {
  const { t } = useTranslation();
  return (
    <ResearchSection
      title={t('companies.company.github')}
      testId={TEST_IDS.companies.researchGithub}
    >
      <p>
        <ExternalLink url={github.url}>{github.login}</ExternalLink>
        <span className="ml-1.5 text-xs text-foreground/55">
          {t('companies.company.publicRepos', { count: github.publicRepos })}
        </span>
      </p>
      {github.description && <p>{github.description}</p>}
      {github.languages.length > 0 && (
        <p>
          <span className="text-foreground/55">{t('companies.company.languages')}: </span>
          {github.languages.join(', ')}
        </p>
      )}
      <ul className="space-y-1">
        {github.repos.map((repo) => (
          <li key={repo.url}>
            <ExternalLink url={repo.url}>{repo.name}</ExternalLink>
            {repo.description && (
              <span className="ml-1.5 text-xs text-foreground/55">{repo.description}</span>
            )}
          </li>
        ))}
      </ul>
    </ResearchSection>
  );
}
