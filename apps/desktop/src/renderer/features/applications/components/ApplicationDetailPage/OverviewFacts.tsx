import { useEffect, useState } from 'react';

import type { Application } from '@ajh/shared';
import { useTranslation } from '@ajh/translations';
import { Button, cn, GlassCard, Input } from '@ajh/ui';

import type { nextActionLabel } from '@/features/applications/lib/stale';

import { formatEventDate } from './detail-format';
import { FieldError, FieldLabel } from './DetailChrome';
import type { OverviewFields } from './useOverviewFields';

const bind = (f: { value: string; onChange: (v: string) => void; onBlur: () => void }) => ({
  value: f.value,
  onChange: (e: { target: { value: string } }) => f.onChange(e.target.value),
  onBlur: f.onBlur,
});

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-foreground/70">
        {label}
      </dt>
      <dd className="text-base text-foreground/90">{children}</dd>
    </div>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {children}
    </div>
  );
}

interface Props {
  application: Application;
  fields: OverviewFields;
  nextState: ReturnType<typeof nextActionLabel>;
  matchLevel: string | null;
  /** Bumped by the "Set follow-up date" step: reveal the editor and focus the date. */
  focusFollowUp: number;
}

/** The Overview side column: key facts, plus the editable fields behind "Edit details". */
export function OverviewFacts({
  application,
  fields,
  nextState,
  matchLevel,
  focusFollowUp,
}: Props) {
  const { t } = useTranslation();
  const { nextAction, contactName, contactEmail, comp } = fields;
  const [editing, setEditing] = useState(focusFollowUp > 0);
  const [seen, setSeen] = useState(focusFollowUp);
  if (focusFollowUp !== seen) {
    setSeen(focusFollowUp);
    setEditing(true);
  }
  useEffect(() => {
    if (focusFollowUp) document.getElementById('appdetail-next-action')?.focus();
  }, [focusFollowUp]);

  const notSet = t('applications.detail.overview.notSet');
  const contact = [application.contactName, application.contactEmail].filter(Boolean).join(' · ');

  return (
    <GlassCard className="space-y-4">
      <dl className="space-y-4">
        {matchLevel && (
          <Fact label={t('applications.detail.overview.matchLabel')}>
            <span className="text-3xl font-semibold text-brand-soft">
              {t(`autopilot.wizard.filter.matchLevel.${matchLevel}`)}
            </span>
          </Fact>
        )}
        {application.baseResumeTitle && (
          <Fact label={t('applications.detail.overview.baseResumeLabel')}>
            <span className="text-sm">{application.baseResumeTitle}</span>
          </Fact>
        )}
        <Fact label={t('applications.detail.overview.appliedLabel')}>
          {application.appliedAt ? formatEventDate(application.appliedAt) : notSet}
        </Fact>
        <Fact label={t('applications.detail.followUpSection')}>
          {application.nextActionAt ? (
            <span className={cn(nextState === 'overdue' && 'text-red-400')}>
              {t(
                nextState === 'overdue'
                  ? 'applications.detail.followUpOverdue'
                  : 'applications.detail.followUpDue',
                { date: formatEventDate(application.nextActionAt) }
              )}
            </span>
          ) : (
            notSet
          )}
        </Fact>
        <Fact label={t('applications.detail.compensationSection')}>
          {application.comp || notSet}
        </Fact>
        <Fact label={t('applications.detail.contactSection')}>{contact || notSet}</Fact>
      </dl>

      <Button
        variant="ghost"
        size="sm"
        aria-expanded={editing}
        aria-controls={editing ? 'appdetail-edit-details' : undefined}
        onClick={() => setEditing((v) => !v)}
      >
        {editing
          ? t('applications.detail.overview.hideDetails')
          : t('applications.detail.overview.editDetails')}
      </Button>

      {editing && (
        <div
          id="appdetail-edit-details"
          className="space-y-4 border-t border-[var(--border-soft)] pt-4"
        >
          <Field id="appdetail-next-action" label={t('applications.detail.nextActionLabel')}>
            <Input
              id="appdetail-next-action"
              variant="default"
              type="date"
              {...bind(nextAction)}
              className="w-full"
            />
            <p
              className={cn(
                'text-fine-print',
                nextState === 'overdue' ? 'text-red-400' : 'text-foreground/70'
              )}
            >
              {nextState === 'overdue'
                ? t('applications.detail.followUpOverdueHint')
                : nextState === 'upcoming'
                  ? t('applications.detail.followUpUpcomingHint')
                  : t('applications.detail.followUpNoneHint')}
            </p>
          </Field>
          <Field id="appdetail-contact-name" label={t('applications.detail.contactNameLabel')}>
            <Input
              id="appdetail-contact-name"
              variant="default"
              placeholder={t('applications.detail.contactNamePlaceholder')}
              {...bind(contactName)}
            />
            {contactName.error && (
              <FieldError>{t('applications.detail.contactSaveError')}</FieldError>
            )}
          </Field>
          <Field id="appdetail-contact-email" label={t('applications.detail.contactEmailLabel')}>
            <Input
              id="appdetail-contact-email"
              variant="default"
              type="email"
              placeholder={t('applications.detail.contactEmailPlaceholder')}
              {...bind(contactEmail)}
            />
            {contactEmail.error && (
              <FieldError>{t('applications.detail.email.emailInvalid')}</FieldError>
            )}
          </Field>
          <Field id="appdetail-comp" label={t('applications.detail.compLabel')}>
            <Input
              id="appdetail-comp"
              variant="default"
              placeholder={t('applications.detail.compPlaceholder')}
              {...bind(comp)}
            />
          </Field>
        </div>
      )}
    </GlassCard>
  );
}
