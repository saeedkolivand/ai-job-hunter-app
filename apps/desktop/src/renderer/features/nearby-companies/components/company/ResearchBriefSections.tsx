import type { ResearchBrief, ResearchFit } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';

import { ExternalLink } from './ExternalLink';
import { BulletList, ResearchSection } from './ResearchSection';

function Facet({ label, items }: { label: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <p>
      <span className="text-foreground/55">{label}: </span>
      {items.join(', ')}
    </p>
  );
}

/** Brief: what the company says about itself, condensed from its own pages. */
export function BriefSection({ brief }: { brief: ResearchBrief }) {
  const { t } = useTranslation();
  return (
    <ResearchSection title={t('companies.company.brief')} testId={TEST_IDS.companies.researchBrief}>
      <p>{brief.summary}</p>
      <Facet label={t('companies.company.products')} items={brief.products} />
      <Facet label={t('companies.company.customers')} items={brief.customers} />
      <Facet label={t('companies.company.techStack')} items={brief.techStack} />
      <Facet label={t('companies.company.values')} items={brief.values} />
      <Facet label={t('companies.company.locations')} items={brief.locations} />
    </ResearchSection>
  );
}

/** Hooks: concrete email openers, each with the page it came from. */
export function HooksSection({ brief }: { brief: ResearchBrief }) {
  const { t } = useTranslation();
  if (brief.hooks.length === 0) return null;
  return (
    <ResearchSection title={t('companies.company.hooks')} testId={TEST_IDS.companies.researchHooks}>
      <ul className="space-y-2">
        {brief.hooks.map((hook, i) => (
          <li key={`${i}-${hook.text}`}>
            <p>{hook.text}</p>
            <ExternalLink url={hook.sourceUrl} className="text-xs text-foreground/55">
              {t('companies.company.hookSource')}
            </ExternalLink>
          </li>
        ))}
      </ul>
    </ResearchSection>
  );
}

/** Why you fit: the brief and roles compared with the résumé. */
export function FitSection({ fit }: { fit: ResearchFit }) {
  const { t } = useTranslation();
  return (
    <ResearchSection title={t('companies.company.fit')} testId={TEST_IDS.companies.researchFit}>
      <p>{fit.angle}</p>
      {fit.overlaps.length > 0 && (
        <div>
          <h3 className="text-xs text-foreground/55">{t('companies.company.overlaps')}</h3>
          <BulletList items={fit.overlaps} />
        </div>
      )}
      {fit.gaps.length > 0 && (
        <div>
          <h3 className="text-xs text-foreground/55">{t('companies.company.gaps')}</h3>
          <BulletList items={fit.gaps} />
        </div>
      )}
    </ResearchSection>
  );
}
