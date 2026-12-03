import { Building2, Globe, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';

import type { SavedCompany } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import {
  Button,
  ConfirmModal,
  EmptyState,
  ErrorState,
  RowSkeleton,
  useNotification,
} from '@ajh/ui';

import { safeHttpUrl } from '@/lib/safe-http-url';
import {
  useDeleteCompanyContact,
  useDeleteSavedCompany,
  useOpenExternal,
  useSavedCompanies,
} from '@/services';

import { SavedContactRow } from './SavedContactRow';

type Pending = { kind: 'contact' | 'company'; id: number } | null;

/** Saved tab: companies the user saved contacts under, with notes and delete. */
export function SavedTab() {
  const { t } = useTranslation();
  const notify = useNotification();
  const navigate = useNavigate();
  const openExternal = useOpenExternal();
  const { data, isLoading, isError, refetch } = useSavedCompanies();
  const deleteContact = useDeleteCompanyContact();
  const deleteCompany = useDeleteSavedCompany();
  const [pending, setPending] = useState<Pending>(null);

  const confirmDelete = async () => {
    if (!pending) return;
    try {
      if (pending.kind === 'contact') await deleteContact.mutateAsync(pending.id);
      else await deleteCompany.mutateAsync(pending.id);
    } catch {
      notify.error({ message: t('companies.saved.deleteFailed') });
    } finally {
      setPending(null);
    }
  };

  if (isLoading) {
    return (
      <div role="status" aria-label={t('companies.searching')} className="space-y-2">
        <RowSkeleton />
        <RowSkeleton />
      </div>
    );
  }
  if (isError) {
    return (
      <ErrorState
        title={t('companies.errorTitle')}
        description={t('companies.saved.loadFailed')}
        onRetry={() => void refetch()}
      />
    );
  }
  const companies: SavedCompany[] = data ?? [];
  if (companies.length === 0) {
    return (
      <EmptyState
        icon={Building2}
        title={t('companies.saved.emptyTitle')}
        description={t('companies.saved.emptyDescription')}
      />
    );
  }

  const isCompany = pending?.kind === 'company';
  const openCompany = (companyId: number) =>
    void navigate({ to: '/companies/$companyId', params: { companyId: String(companyId) } });
  return (
    <>
      <ul data-testid={TEST_IDS.companies.savedList} className="space-y-3">
        {companies.map(({ company, contacts }) => {
          const website = safeHttpUrl(company.website);
          return (
            <li
              key={company.id}
              data-testid={TEST_IDS.companies.savedCompany}
              className="rounded-lg border border-[var(--border-clear)] bg-white/[0.03] px-3 py-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate text-body-strong text-foreground/90">
                    <Button
                      variant="unstyled"
                      data-testid={TEST_IDS.companies.companyLink}
                      onClick={() => openCompany(company.id)}
                      className="truncate underline-offset-2 hover:underline"
                    >
                      {company.name}
                    </Button>
                  </h3>
                  <p className="mt-0.5 text-xs text-foreground/55">
                    {t('companies.saved.contactsCount', { count: contacts.length })}
                    {company.address && ` · ${company.address}`}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="ghost"
                    data-testid={TEST_IDS.companies.companyResearchAction}
                    aria-label={`${t('companies.company.research')}: ${company.name}`}
                    onClick={() => openCompany(company.id)}
                  >
                    <Search size={12} aria-hidden="true" />
                    {t('companies.company.research')}
                  </Button>
                  {website && (
                    <Button size="sm" variant="ghost" onClick={() => openExternal.mutate(website)}>
                      <Globe size={12} aria-hidden="true" />
                      {t('companies.openWebsite')}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    data-testid={TEST_IDS.companies.deleteCompany}
                    aria-label={`${t('companies.saved.deleteCompany')}: ${company.name}`}
                    onClick={() => setPending({ kind: 'company', id: company.id })}
                  >
                    <Trash2 size={12} aria-hidden="true" />
                    {t('companies.saved.deleteCompany')}
                  </Button>
                </div>
              </div>
              {contacts.length === 0 ? (
                <p className="mt-2 text-xs text-foreground/55">{t('companies.saved.noContacts')}</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {contacts.map((c) => (
                    <SavedContactRow
                      key={c.id}
                      contact={c}
                      onOpenExternal={(url) => openExternal.mutate(url)}
                      onDelete={() => setPending({ kind: 'contact', id: c.id })}
                    />
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      <ConfirmModal
        open={pending !== null}
        onClose={() => setPending(null)}
        onConfirm={() => void confirmDelete()}
        title={t(
          isCompany ? 'companies.saved.deleteCompanyTitle' : 'companies.saved.deleteContactTitle'
        )}
        description={t(
          isCompany
            ? 'companies.saved.deleteCompanyDescription'
            : 'companies.saved.deleteContactDescription'
        )}
        confirmText={t('companies.saved.confirmDelete')}
        cancelText={t('companies.saved.cancel')}
        closeAriaLabel={t('common.close')}
        variant="danger"
        isConfirming={deleteContact.isPending || deleteCompany.isPending}
      />
    </>
  );
}
