import { Copy, Link2, Mail } from 'lucide-react';

import type { LookupContact, NearbyCompany } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { Button, useNotification } from '@ajh/ui';

import { safeHttpUrl, safeMailto } from '@/lib/safe-http-url';
import { useSaveCompanyContact } from '@/services';

import { confidenceBand, sourceKey, toCompanyInput, verificationKey } from '../lib/helpers';

interface Props {
  contact: LookupContact;
  company: NearbyCompany;
  onOpenExternal: (url: string) => void;
}

/** One found contact: identity, source badge + link, Save / Copy email / mailto. */
export function ContactItem({ contact, company, onOpenExternal }: Props) {
  const { t } = useTranslation();
  const notify = useNotification();
  const save = useSaveCompanyContact();
  const email = contact.email?.trim() ?? '';
  const name = contact.name?.trim() ?? '';
  const mailto = safeMailto(email);
  const sourceUrl = safeHttpUrl(contact.sourceUrl);
  const band = confidenceBand(contact.confidence);
  const verifyKey = verificationKey(contact.verification);

  const handleSave = async () => {
    try {
      await save.mutateAsync({
        company: toCompanyInput(company),
        contact: {
          name,
          role: contact.role ?? '',
          email,
          source: contact.source,
          sourceUrl: contact.sourceUrl,
        },
      });
    } catch {
      notify.error({ message: t('companies.contacts.saveFailed') });
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      notify.success({ message: t('companies.contacts.copied') });
    } catch {
      notify.error({ message: t('companies.contacts.copyFailed') });
    }
  };

  return (
    <li
      data-testid={TEST_IDS.companies.contactRow}
      className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-white/[0.03] px-2.5 py-2"
    >
      <div className="min-w-0">
        <p className="truncate text-sm text-foreground/90">
          {name || (contact.kind === 'person' ? t('companies.contacts.unnamed') : email)}
          {contact.role && (
            <span className="ml-1.5 text-xs text-foreground/55">{contact.role}</span>
          )}
        </p>
        {name && email && <p className="truncate text-xs text-foreground/65">{email}</p>}
        <p className="mt-0.5 flex items-center gap-2 text-[11px] text-foreground/55">
          <span className="rounded bg-foreground/10 px-1.5 py-0.5">
            {t(sourceKey(contact.source))}
          </span>
          {band && typeof contact.confidence === 'number' && (
            <span>
              {t('companies.contacts.confidence', {
                pct: contact.confidence,
                band: t(`companies.contacts.confidence${band}`),
              })}
            </span>
          )}
          {contact.source === 'hunter' && verifyKey && <span>{t(verifyKey)}</span>}
          {sourceUrl && (
            <Button
              variant="unstyled"
              onClick={() => onOpenExternal(sourceUrl)}
              className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-foreground/80"
            >
              <Link2 size={10} aria-hidden="true" />
              {t('companies.contacts.viewSource')}
            </Button>
          )}
        </p>
      </div>
      <div className="flex items-center gap-1.5">
        {email && (
          <Button
            size="sm"
            variant="ghost"
            data-testid={TEST_IDS.companies.copyEmail}
            onClick={() => void handleCopy()}
          >
            <Copy size={12} aria-hidden="true" />
            {t('companies.contacts.copyEmail')}
          </Button>
        )}
        {mailto && (
          <a
            href={mailto}
            className="inline-flex h-7 items-center gap-1.5 rounded-lg px-2 text-xs text-foreground/80 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
          >
            <Mail size={12} aria-hidden="true" />
            {t('companies.contacts.sendEmail')}
          </a>
        )}
        <Button
          size="sm"
          variant="primary"
          data-testid={TEST_IDS.companies.saveContact}
          loading={save.isPending}
          disabled={save.isSuccess}
          onClick={() => void handleSave()}
        >
          {save.isSuccess ? `${t('companies.contacts.saved')} ✓` : t('companies.contacts.save')}
        </Button>
      </div>
    </li>
  );
}
