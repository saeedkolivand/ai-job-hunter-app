import { ExternalLink, Globe, MapPin, Search, Users } from 'lucide-react';

import type { NearbyCompany, NearbyCompanyCategory } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { Button, cn } from '@ajh/ui';

import { safeHttpUrl } from '@/lib/safe-http-url';

import { categoryLabel } from '../lib/helpers';
import { ContactsPanel } from './ContactsPanel';

interface Props {
  rowId: string;
  /** 1-based position in distance order; matches the numbered map pin. */
  index: number;
  company: NearbyCompany;
  requested: NearbyCompanyCategory;
  highlighted: boolean;
  onSelect: () => void;
  expanded: boolean;
  onToggleContacts: () => void;
  onOpenExternal: (url: string) => void;
  onSearchJobs: (name: string) => void;
}

/** One result row: facts, actions, and the expandable contacts panel. */
export function CompanyRow({
  rowId,
  index,
  company,
  requested,
  highlighted,
  onSelect,
  expanded,
  onToggleContacts,
  onOpenExternal,
  onSearchJobs,
}: Props) {
  const { t } = useTranslation();
  const website = safeHttpUrl(company.website);
  const osm = safeHttpUrl(company.osmUrl);
  const panelId = `companies-contacts-${company.osmUrl.replace(/\W+/g, '-')}`;

  return (
    <li
      id={rowId}
      data-testid={TEST_IDS.companies.row}
      aria-current={highlighted ? 'true' : undefined}
      onMouseEnter={onSelect}
      onFocusCapture={onSelect}
      className={cn(
        'rounded-lg border border-[var(--border-clear)] bg-white/[0.03] px-3 py-2.5',
        highlighted && 'border-l-4 border-brand/60 bg-brand/5'
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="flex items-baseline gap-2 text-body-strong text-foreground/90">
            <span aria-hidden="true" className="text-xs tabular-nums text-foreground/55">
              {index}.
            </span>
            <span className="truncate">{company.name}</span>
            <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
              {t('companies.distanceKm', { km: company.distanceKm.toFixed(1) })}
            </span>
          </h3>
          <p className="mt-0.5 text-xs text-foreground/60">
            {categoryLabel(t, requested, company.category)}
          </p>
          {company.address && (
            <p className="mt-0.5 flex items-center gap-1 text-xs text-foreground/55">
              <MapPin size={11} aria-hidden="true" />
              {company.address}
            </p>
          )}
        </div>
        <div
          role="group"
          aria-label={t('companies.rowActions', { name: company.name })}
          className="flex flex-wrap items-center gap-1.5"
        >
          {website && (
            <Button size="sm" variant="ghost" onClick={() => onOpenExternal(website)}>
              <Globe size={12} aria-hidden="true" />
              {t('companies.openWebsite')}
            </Button>
          )}
          {osm && (
            <Button size="sm" variant="ghost" onClick={() => onOpenExternal(osm)}>
              <ExternalLink size={12} aria-hidden="true" />
              {t('companies.openOsm')}
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            data-testid={TEST_IDS.companies.searchJobs}
            onClick={() => onSearchJobs(company.name)}
          >
            <Search size={12} aria-hidden="true" />
            {t('companies.searchJobs')}
          </Button>
          {website && (
            <Button
              size="sm"
              variant="primary"
              data-testid={TEST_IDS.companies.findContacts}
              aria-expanded={expanded}
              aria-controls={expanded ? panelId : undefined}
              onClick={onToggleContacts}
            >
              <Users size={12} aria-hidden="true" />
              {expanded ? t('companies.hideContacts') : t('companies.findContacts')}
            </Button>
          )}
        </div>
      </div>
      {expanded && website && (
        <ContactsPanel
          id={panelId}
          company={company}
          website={website}
          onOpenExternal={onOpenExternal}
        />
      )}
    </li>
  );
}
