import type { LookupContact, NearbyCompany } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { Button, RowSkeleton } from '@ajh/ui';

import { useCompanyContactsLookup } from '@/services';

import { warningText } from '../lib/helpers';
import { ContactItem } from './ContactItem';

interface Props {
  id: string;
  company: NearbyCompany;
  website: string;
  countryCode?: string;
  onOpenExternal: (url: string) => void;
}

/** Group contacts: people first, inboxes second (order within a group is preserved). */
export function splitContacts(contacts: readonly LookupContact[]) {
  return {
    people: contacts.filter((c) => c.kind === 'person'),
    inboxes: contacts.filter((c) => c.kind !== 'person'),
  };
}

/** Expandable "Find contacts" panel under a result row. */
export function ContactsPanel({ id, company, website, countryCode, onOpenExternal }: Props) {
  const { t } = useTranslation();
  const lookup = useCompanyContactsLookup(website, company.name, true, {
    countryCode,
    postcode: company.postcode,
    city: company.city,
  });
  const { people, inboxes } = splitContacts(lookup.data?.contacts ?? []);
  const allWarnings = lookup.data?.warnings ?? [];
  // The backend's no-provider warning is shown as the dedicated hint, not twice.
  const noNames = allWarnings.some((w) => w.code === 'namesNoProvider');
  const warnings = allWarnings.filter((w) => w.code !== 'namesNoProvider');
  const pages = lookup.data?.pagesVisited ?? [];
  const groups = [
    { titleKey: 'companies.contacts.people', rows: people },
    { titleKey: 'companies.contacts.inboxes', rows: inboxes },
  ];

  return (
    <section
      id={id}
      data-testid={TEST_IDS.companies.contactsPanel}
      aria-label={t('companies.contacts.panel', { name: company.name })}
      aria-busy={lookup.isFetching}
      className="mt-3 space-y-3 border-t border-[var(--border-clear)] pt-3"
    >
      {lookup.isLoading && (
        <div role="status" className="space-y-2">
          <p className="text-xs text-foreground/60">{t('companies.contacts.loading')}</p>
          <RowSkeleton />
          <RowSkeleton />
        </div>
      )}

      {lookup.isError && (
        <div role="alert" className="flex items-center gap-2 text-xs text-red-400/80">
          {t('companies.contacts.lookupFailed')}
          <Button size="sm" variant="ghost" onClick={() => void lookup.refetch()}>
            {t('companies.contacts.retry')}
          </Button>
        </div>
      )}

      {lookup.isSuccess && people.length + inboxes.length === 0 && (
        <p className="text-xs text-foreground/60">{t('companies.contacts.empty')}</p>
      )}

      {groups.map(({ titleKey, rows }) =>
        rows.length > 0 ? (
          <div key={titleKey}>
            <h4 className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-foreground/55">
              {t(titleKey)}
            </h4>
            <ul className="space-y-1.5">
              {rows.map((c, i) => (
                <ContactItem
                  key={`${c.email ?? c.name ?? ''}|${c.sourceUrl}|${i}`}
                  contact={c}
                  company={company}
                  onOpenExternal={onOpenExternal}
                />
              ))}
            </ul>
          </div>
        ) : null
      )}

      {noNames && (
        <p data-testid={TEST_IDS.companies.noNamesHint} className="text-[11px] text-foreground/55">
          {t('companies.contacts.noNames')}
        </p>
      )}

      {lookup.isSuccess && (
        <p role="status" className="sr-only">
          {t('companies.contacts.found', { count: people.length + inboxes.length })}
        </p>
      )}

      {pages.length > 0 && (
        <details className="text-[11px] text-foreground/45">
          <summary className="cursor-pointer">
            {t('companies.contacts.checked', { count: pages.length })}
          </summary>
          <ul className="mt-1 space-y-0.5 break-all">
            {pages.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </details>
      )}

      {warnings.length > 0 && (
        <div className="text-[11px] text-foreground/45">
          <p>{t('companies.contacts.warnings')}:</p>
          <ul className="list-disc pl-4">
            {warnings.map((w, i) => (
              <li key={i}>{warningText(t, w)}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
