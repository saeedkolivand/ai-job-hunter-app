import {
  Building2,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  Phone,
  Search,
  Users,
} from 'lucide-react';
import { useRef, useState } from 'react';

import type { NearbyCompany, NearbyCompanyCategory } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { Button, cn, useNotification } from '@ajh/ui';

import { safeHttpUrl, safeMailto } from '@/lib/safe-http-url';
import { useSaveCompanyContact } from '@/services';

import { categoryLabel, ownCategoryLabel, safeTel } from '../lib/helpers';
import { ContactsPanel } from './ContactsPanel';

import './companies-categories.css';

interface Props {
  rowId: string;
  /** 1-based position in distance order; matches the numbered map pin. */
  index: number;
  company: NearbyCompany;
  requested: NearbyCompanyCategory;
  /** Country of the search centre, for register lookups. */
  countryCode?: string;
  /** Colour slot of the company's category (see `map/categories.ts`). */
  slot: number;
  /** Clicked / Enter-activated (rings its pin, zooms the map to it). */
  selected: boolean;
  /** Hovered or focused here or on its map pin. */
  hovered: boolean;
  /** Split view: actions stay hidden until hover / focus-within / selection; own category label. */
  compact?: boolean;
  onSelect: () => void;
  onHover: (hovered: boolean) => void;
  expanded: boolean;
  onToggleContacts: () => void;
  onOpenExternal: (url: string) => void;
  onSearchJobs: (name: string) => void;
  onOpenCompany: (name: string) => void;
}

/** One result row: facts, actions, and the expandable contacts panel. */
export function CompanyRow({
  rowId,
  index,
  company,
  requested,
  countryCode,
  slot,
  selected,
  hovered,
  compact = false,
  onSelect,
  onHover,
  expanded,
  onToggleContacts,
  onOpenExternal,
  onSearchJobs,
  onOpenCompany,
}: Props) {
  const { t } = useTranslation();
  const website = safeHttpUrl(company.website);
  const osm = safeHttpUrl(company.osmUrl);
  const mailto = safeMailto(company.email);
  const trimmedName = company.name.trim();
  const phone = company.phone?.trim();
  const tel = safeTel(phone);
  const notify = useNotification();
  const save = useSaveCompanyContact();
  const [copied, setCopied] = useState(false);
  // Pointer and keyboard focus are tracked apart: the highlight clears only when both are gone.
  const pointer = useRef(false);
  const focused = useRef(false);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(company.email ?? '');
      setCopied(true);
    } catch {
      notify.error({ message: t('companies.contacts.copyFailed') });
    }
  };
  const saveEmail = async () => {
    try {
      await save.mutateAsync({
        company: {
          name: company.name,
          website: company.website ?? '',
          address: company.address ?? '',
          lat: company.lat,
          lon: company.lon,
          category: company.category,
          osmUrl: company.osmUrl,
        },
        contact: {
          email: company.email,
          source: 'osm',
          sourceUrl: company.osmUrl,
          name: '',
          role: '',
        },
      });
    } catch {
      notify.error({ message: t('companies.contacts.saveFailed') });
    }
  };
  const panelId = `companies-contacts-${company.osmUrl.replace(/\W+/g, '-')}`;

  return (
    <li
      id={rowId}
      data-testid={TEST_IDS.companies.row}
      aria-current={selected ? 'true' : undefined}
      onMouseEnter={() => {
        pointer.current = true;
        onHover(true);
      }}
      onMouseLeave={() => {
        pointer.current = false;
        onHover(focused.current);
      }}
      onFocusCapture={() => {
        focused.current = true;
        onHover(true);
      }}
      onBlurCapture={(e) => {
        // Focus moving between controls inside the card is not leaving it.
        if (e.currentTarget.contains(e.relatedTarget)) return;
        focused.current = false;
        onHover(pointer.current);
      }}
      onClick={(e) => {
        // Buttons and links inside the card keep their own meaning.
        if (!(e.target as HTMLElement).closest('a,button,input')) onSelect();
      }}
      className={cn(
        'group surface-card cursor-pointer px-4 py-3 shadow-sm transition-[box-shadow,transform,border-color] duration-200 motion-reduce:transition-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50',
        hovered && '-translate-y-px border-brand/40 shadow-md',
        selected && 'border-brand shadow-md ring-2 ring-brand/30'
      )}
    >
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className={cn('cm-num mt-0.5', `cm-cat-${slot}`)}>
          {index}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="flex items-baseline gap-2 text-body-strong text-foreground/90">
            <Button
              variant="unstyled"
              onClick={onSelect}
              className="min-w-0 truncate text-left"
              title={company.name}
            >
              {company.name}
            </Button>
            <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
              {t('companies.distanceKm', { km: company.distanceKm.toFixed(1) })}
            </span>
          </h3>
          <p className="mt-0.5 text-xs text-foreground/60">
            {compact
              ? ownCategoryLabel(company.category)
              : categoryLabel(t, requested, company.category)}
          </p>
          {company.address && (
            <p className="mt-0.5 flex items-center gap-1 text-xs text-foreground/55">
              <MapPin size={11} aria-hidden="true" />
              {company.address}
            </p>
          )}
          {(mailto || phone) && (
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-foreground/75">
              {mailto && (
                <span className="inline-flex items-center gap-1">
                  <Mail size={11} aria-hidden="true" />
                  <a
                    href={mailto}
                    className="underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
                  >
                    {company.email}
                  </a>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="whitespace-nowrap"
                    data-testid={TEST_IDS.companies.copyEmail}
                    onClick={() => void copyEmail()}
                  >
                    {copied ? (
                      <Check size={12} aria-hidden="true" />
                    ) : (
                      <Copy size={12} aria-hidden="true" />
                    )}
                    {copied ? t('companies.contacts.copied') : t('companies.contacts.copyEmail')}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="whitespace-nowrap"
                    data-testid={TEST_IDS.companies.saveEmail}
                    disabled={save.isPending || save.isSuccess}
                    onClick={() => void saveEmail()}
                  >
                    {save.isSuccess
                      ? `${t('companies.contacts.saved')} ✓`
                      : t('companies.contacts.saveContact')}
                  </Button>
                </span>
              )}
              {phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone size={11} aria-hidden="true" />
                  {tel ? (
                    <a
                      href={tel}
                      className="underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
                    >
                      {phone}
                    </a>
                  ) : (
                    <span>{phone}</span>
                  )}
                </span>
              )}
              <span className="text-foreground/55">{t('companies.contacts.fromOsm')}</span>
            </div>
          )}
          <div
            role="group"
            aria-label={t('companies.rowActions', { name: company.name })}
            className={cn(
              'mt-2 flex flex-wrap items-center gap-1.5',
              // Hidden but still in the DOM and keyboard-reachable: focus-within reveals it.
              compact &&
                !(hovered || selected || expanded) &&
                'mt-0 max-h-0 overflow-hidden opacity-0 group-focus-within:mt-2 group-focus-within:max-h-24 group-focus-within:opacity-100',
              compact &&
                'transition-[opacity,max-height] duration-200 motion-reduce:transition-none'
            )}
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
            {trimmedName && (
              <Button
                size="sm"
                variant="ghost"
                data-testid={TEST_IDS.companies.openCompanyPage}
                aria-label={t('companies.company.viewCompany', { name: trimmedName })}
                onClick={() => onOpenCompany(trimmedName)}
              >
                <Building2 size={12} aria-hidden="true" />
                {t('companies.companyPage')}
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
      </div>
      {expanded && website && (
        <ContactsPanel
          id={panelId}
          company={company}
          website={website}
          countryCode={countryCode}
          onOpenExternal={onOpenExternal}
        />
      )}
    </li>
  );
}
