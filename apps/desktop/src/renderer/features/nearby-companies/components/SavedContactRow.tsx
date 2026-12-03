import { Link2, Mail, Send, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';

import type { SavedCompanyContact } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { Button, TextArea, useNotification } from '@ajh/ui';

import { safeHttpUrl, safeMailto } from '@/lib/safe-http-url';
import { useUpdateContactNotes } from '@/services';

import { sourceKey } from '../lib/helpers';

interface Props {
  contact: SavedCompanyContact;
  onOpenExternal: (url: string) => void;
  onDelete: () => void;
  /** Opens the cold-intro modal; the action is shown only for a contact with an email. */
  onDraftCold?: () => void;
}

/** One saved contact with an editable notes field (saved on blur) and delete. */
export function SavedContactRow({ contact, onOpenExternal, onDelete, onDraftCold }: Props) {
  const { t } = useTranslation();
  const notify = useNotification();
  const updateNotes = useUpdateContactNotes();
  const [notes, setNotes] = useState(contact.notes);
  // Last value handed to the backend (not the persisted one): a revert while a save is in flight must still persist.
  const lastSubmitted = useRef(contact.notes);
  const mailto = safeMailto(contact.email);
  const sourceUrl = safeHttpUrl(contact.sourceUrl);
  const label = contact.name || contact.email || t('companies.contacts.unnamed');

  const saveNotes = async () => {
    if (notes === lastSubmitted.current) return;
    const previous = lastSubmitted.current;
    lastSubmitted.current = notes;
    try {
      await updateNotes.mutateAsync({ contactId: contact.id, notes });
    } catch {
      if (lastSubmitted.current === notes) lastSubmitted.current = previous;
      notify.error({ message: t('companies.saved.notesFailed') });
    }
  };

  return (
    <li
      data-testid={TEST_IDS.companies.savedContact}
      className="rounded-md bg-white/[0.03] px-2.5 py-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm text-foreground/90">
            {label}
            {contact.role && (
              <span className="ml-1.5 text-xs text-foreground/55">{contact.role}</span>
            )}
          </p>
          {contact.name && contact.email && (
            <p className="truncate text-xs text-foreground/65">{contact.email}</p>
          )}
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-foreground/55">
            <span className="rounded bg-foreground/10 px-1.5 py-0.5">
              {t(sourceKey(contact.source))}
            </span>
            {sourceUrl && (
              <Button
                variant="unstyled"
                onClick={() => onOpenExternal(sourceUrl)}
                className="inline-flex items-center gap-1 text-[11px] text-foreground/55 underline underline-offset-2 hover:text-foreground/80"
              >
                <Link2 size={10} aria-hidden="true" />
                {t('companies.contacts.viewSource')}
              </Button>
            )}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {mailto && (
            <a
              href={mailto}
              className="inline-flex h-7 items-center gap-1.5 rounded-lg px-2 text-xs text-foreground/80 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
            >
              <Mail size={12} aria-hidden="true" />
              {t('companies.contacts.sendEmail')}
            </a>
          )}
          {onDraftCold && mailto && (
            <Button
              size="sm"
              variant="ghost"
              data-testid={TEST_IDS.companies.draftColdEmail}
              aria-label={`${t('companies.company.draftCold')}: ${label}`}
              onClick={onDraftCold}
            >
              <Send size={12} aria-hidden="true" />
              {t('companies.company.draftCold')}
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            data-testid={TEST_IDS.companies.deleteContact}
            aria-label={`${t('companies.saved.deleteContact')}: ${label}`}
            onClick={onDelete}
          >
            <Trash2 size={12} aria-hidden="true" />
            {t('companies.saved.deleteContact')}
          </Button>
        </div>
      </div>
      <TextArea
        data-testid={TEST_IDS.companies.notes}
        aria-label={`${t('companies.saved.notes')}: ${label}`}
        placeholder={t('companies.saved.notesPlaceholder')}
        rows={2}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        onBlur={() => void saveNotes()}
        className="mt-2 text-xs"
      />
    </li>
  );
}
