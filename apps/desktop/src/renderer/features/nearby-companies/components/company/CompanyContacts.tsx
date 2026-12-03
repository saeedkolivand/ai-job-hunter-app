import { useState } from 'react';

import type { SavedCompanyContact } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { ConfirmModal, useNotification } from '@ajh/ui';

import type { ColdIntroRecipient } from '@/components/assistants';
import { useDeleteCompanyContact, useOpenExternal } from '@/services';

import { SavedContactRow } from '../SavedContactRow';
import { ResearchSection } from './ResearchSection';

/** The company's saved contacts, reusing the Saved tab's row (notes, mail, delete). */
export function CompanyContacts({
  contacts,
  onDraftCold,
}: {
  contacts: SavedCompanyContact[];
  onDraftCold: (r: ColdIntroRecipient) => void;
}) {
  const { t } = useTranslation();
  const notify = useNotification();
  const openExternal = useOpenExternal();
  const deleteContact = useDeleteCompanyContact();
  const [pending, setPending] = useState<number | null>(null);

  const confirmDelete = async () => {
    if (pending === null) return;
    try {
      await deleteContact.mutateAsync(pending);
    } catch {
      notify.error({ message: t('companies.saved.deleteFailed') });
    } finally {
      setPending(null);
    }
  };

  return (
    <ResearchSection
      title={t('companies.company.contacts')}
      testId={TEST_IDS.companies.companyContacts}
    >
      {contacts.length === 0 ? (
        <p className="text-xs text-foreground/55">{t('companies.saved.noContacts')}</p>
      ) : (
        <ul className="space-y-2">
          {contacts.map((c) => (
            <SavedContactRow
              key={c.id}
              contact={c}
              onOpenExternal={(url) => openExternal.mutate(url)}
              onDelete={() => setPending(c.id)}
              onDraftCold={() => onDraftCold({ name: c.name, role: c.role, email: c.email })}
            />
          ))}
        </ul>
      )}
      <ConfirmModal
        open={pending !== null}
        onClose={() => setPending(null)}
        onConfirm={() => void confirmDelete()}
        title={t('companies.saved.deleteContactTitle')}
        description={t('companies.saved.deleteContactDescription')}
        confirmText={t('companies.saved.confirmDelete')}
        cancelText={t('companies.saved.cancel')}
        closeAriaLabel={t('common.close')}
        variant="danger"
        isConfirming={deleteContact.isPending}
      />
    </ResearchSection>
  );
}
