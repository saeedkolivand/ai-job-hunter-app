import { Trash2 } from 'lucide-react';
import { useState } from 'react';

import type { ReferralContact, ReferralStatus } from '@ajh/shared/ipc';
import { useTranslation } from '@ajh/translations';
import { Button, ConfirmModal, SegmentedControl } from '@ajh/ui';

import { useRemoveReferral, useUpsertReferral } from '@/services';

interface Props {
  contacts: ReferralContact[];
  /** Overrides for the Outreach modal, which reuses this list; the referral modal passes none. */
  title?: string;
  deleteConfirmTitle?: string;
  deleteConfirmDescription?: string;
  /** Names a row's purpose in its sub-line (Outreach rows differ by purpose). */
  purposeLabel?: (purpose: ReferralContact['purpose']) => string;
}

const STATUSES: ReferralStatus[] = ['draft', 'sent', 'replied'];

/** Above the referral modal (650) so the delete confirm is not rendered behind it. */
const CONFIRM_Z_INDEX = 700;

/** The contact's saved drafts, collapsed by default so a saved message can be reviewed. */
function SavedDrafts({ contact }: { contact: ReferralContact }) {
  const { t } = useTranslation();
  const drafts = [
    { key: 'message', text: contact.messageDraft },
    { key: 'email', text: contact.emailDraft },
    { key: 'invite', text: contact.inviteNoteDraft },
  ].filter((d) => d.text?.trim());
  if (drafts.length === 0) return null;
  return (
    <details className="text-[10px] text-foreground/60">
      <summary className="cursor-pointer select-none text-foreground/50 hover:text-foreground/80">
        {t('autopilot.referral.drafts.toggle')}
      </summary>
      <div className="mt-1.5 space-y-1.5">
        {drafts.map((d) => (
          <div key={d.key}>
            <p className="font-medium text-foreground/60">
              {t(`autopilot.referral.drafts.${d.key}`)}
            </p>
            <p className="whitespace-pre-wrap break-words">{d.text}</p>
          </div>
        ))}
      </div>
    </details>
  );
}

/**
 * The existing referral contacts saved for this job: person/role/company, the
 * channel, an inline status control (draft → sent → replied), notes, and delete.
 * Edits persist through {@link useUpsertReferral}; delete is optimistic via
 * {@link useRemoveReferral}.
 */
export function ReferralList({
  contacts,
  title,
  deleteConfirmTitle,
  deleteConfirmDescription,
  purposeLabel,
}: Props) {
  const { t } = useTranslation();
  const upsert = useUpsertReferral();
  const remove = useRemoveReferral();
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  if (contacts.length === 0) return null;

  const channelLabel = (channel: ReferralContact['channel']) =>
    t(`autopilot.referral.channel.${channel}`);

  return (
    <div className="space-y-2">
      <p className="text-[11px] font-medium text-foreground/70">
        {title ?? t('autopilot.referral.savedTitle')} ({contacts.length})
      </p>
      {contacts.map((c) => (
        <div key={c.id} className="surface-card space-y-2 rounded-lg px-3 py-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-[12px] font-medium text-foreground/85">
                {c.personName}
                {c.personRole ? (
                  <span className="font-normal text-foreground/45"> · {c.personRole}</span>
                ) : null}
              </p>
              <p className="truncate text-[10px] text-foreground/40">
                {purposeLabel ? `${purposeLabel(c.purpose)} · ` : ''}
                {channelLabel(c.channel)} · {c.companyName}
              </p>
            </div>
            <Button
              variant="unstyled"
              type="button"
              onClick={() => setPendingDelete(c.id)}
              title={t('autopilot.referral.delete')}
              aria-label={t('autopilot.referral.delete')}
              className="shrink-0 rounded p-1 text-foreground/30 transition-colors hover:text-red-300/80"
            >
              <Trash2 size={13} />
            </Button>
          </div>

          <SegmentedControl<ReferralStatus>
            size="sm"
            tone="brand"
            ariaLabel={t('autopilot.referral.status.label')}
            value={c.status}
            onChange={(status) =>
              // Full-row upsert: the backend overwrites every column by id (only
              // createdAt is preserved), so a partial { id, status } would blank
              // personName/company/drafts/notes. Re-send the whole contact.
              upsert.mutate({
                id: c.id,
                jobUrl: c.jobUrl,
                companyName: c.companyName,
                personName: c.personName,
                personRole: c.personRole,
                linkedinUrl: c.linkedinUrl,
                emailDraft: c.emailDraft,
                messageDraft: c.messageDraft,
                inviteNoteDraft: c.inviteNoteDraft,
                channel: c.channel,
                status,
                notes: c.notes,
                // Re-send the purpose: omitting it would demote an Outreach row to 'referral'.
                purpose: c.purpose,
              })
            }
            options={STATUSES.map((s) => ({
              value: s,
              label: t(`autopilot.referral.status.${s}`),
            }))}
          />

          {c.notes ? <p className="text-[10px] text-foreground/50">{c.notes}</p> : null}

          <SavedDrafts contact={c} />
        </div>
      ))}

      <ConfirmModal
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) remove.mutate(pendingDelete);
          setPendingDelete(null);
        }}
        title={deleteConfirmTitle ?? t('autopilot.referral.deleteConfirmTitle')}
        description={deleteConfirmDescription ?? t('autopilot.referral.deleteConfirmDesc')}
        confirmText={t('autopilot.referral.delete')}
        variant="danger"
        zIndex={CONFIRM_Z_INDEX}
      />
    </div>
  );
}
