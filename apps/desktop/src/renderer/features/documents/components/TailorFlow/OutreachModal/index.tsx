import { Check, Mail, Send, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useState } from 'react';

import type { AutopilotFoundJob } from '@ajh/shared';
import type { ReferralChannel } from '@ajh/shared/ipc';
import { useTranslation } from '@ajh/translations';
import { Button, Input, ModalShell, SegmentedControl, TextArea } from '@ajh/ui';

import { ModelSelector, useCanUseAI, useSelectedModel } from '@/components/ui/ModelSelector';
import { CONNECTION_NOTE_LIMIT } from '@/lib/generate';
import { COPY_FEEDBACK_MS, TOOLTIP_HIDE_MS } from '@/lib/timings';
import { useReferrals, useUpsertReferral } from '@/services';
import type { OutreachPurpose } from '@/store/session-store';

import { ReferralDraftOutput } from '../ReferralModal/ReferralDraftOutput';
import { ReferralList } from '../ReferralModal/ReferralList';
import { WizardField } from '../WizardField';
import { buildMailto } from './mailto';
import { readOutreachSeed, useOutreachDraft } from './useOutreachDraft';

interface Props {
  job: AutopilotFoundJob;
  /** The résumé in scope — the only source of factual claims for the draft. */
  resume: string;
  /** When the application was sent (ms), if known — lets a follow-up say how long ago. */
  appliedAt?: number;
  onClose: () => void;
}

const PURPOSES: OutreachPurpose[] = ['recruiter', 'hiring_manager', 'follow_up', 'thank_you'];
const COLD_CHANNELS: ReferralChannel[] = ['email', 'linkedin_message', 'connection_note'];
const REPLY_CHANNELS: ReferralChannel[] = ['email', 'linkedin_message'];
const DAY_MS = 86_400_000;

const isOutreach = (p: string): p is OutreachPurpose => (PURPOSES as string[]).includes(p);

/** A connection note is only for a cold introduction; follow-ups and thank-yous are replies. */
const channelsFor = (purpose: OutreachPurpose) =>
  purpose === 'recruiter' || purpose === 'hiring_manager' ? COLD_CHANNELS : REPLY_CHANNELS;

/** Map the chosen channel to the matching persisted draft field. */
function draftField(channel: ReferralChannel): 'emailDraft' | 'messageDraft' | 'inviteNoteDraft' {
  if (channel === 'email') return 'emailDraft';
  if (channel === 'linkedin_message') return 'messageDraft';
  return 'inviteNoteDraft';
}

/**
 * Outreach helper (#1584): a message to one named person about this job — a cold
 * introduction to a recruiter / hiring manager, a follow-up after applying, or a
 * thank-you after an interview. Every field about the person is typed by the user
 * (ADR-011); drafts are résumé-grounded and saved on the referral store tagged with
 * their purpose. The referral helper stays separate (`ReferralModal`).
 */
export function OutreachModal({ job, resume, appliedAt, onClose }: Props) {
  const { t } = useTranslation();
  const model = useSelectedModel();
  const { canUse, reason } = useCanUseAI();

  // A draft still running (or finished) for this job survives closing the modal (rule 16).
  const [seed] = useState(() => readOutreachSeed(job.url));
  const [purpose, setPurpose] = useState<OutreachPurpose>(seed?.purpose ?? 'recruiter');
  const [personName, setPersonName] = useState(seed?.personName ?? '');
  const [personRole, setPersonRole] = useState(seed?.personRole ?? '');
  const [email, setEmail] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [channel, setChannel] = useState<ReferralChannel>(seed?.channel ?? 'email');
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [improveInstruction, setImproveInstruction] = useState('');
  // Whole days since applying, fixed when the modal opens (impure `Date.now()` stays out of render).
  const [daysSinceApplied] = useState(() =>
    appliedAt ? Math.max(0, Math.floor((Date.now() - appliedAt) / DAY_MS)) : undefined
  );

  const contacts = useReferrals(job.url);
  // The store also holds referral rows for this job; this modal only owns the four purposes.
  const outreach = (contacts.data ?? []).filter((c) => isOutreach(c.purpose));
  const upsert = useUpsertReferral();
  const gen = useOutreachDraft({
    jobUrl: job.url,
    purpose,
    personName,
    personRole,
    notes,
    daysSinceApplied,
    companyName: job.company,
    jobTitle: job.title,
    resume,
    channel,
    model,
    canUse,
  });

  const channels = channelsFor(purpose);
  const changePurpose = (next: OutreachPurpose) => {
    setPurpose(next);
    if (!channelsFor(next).includes(channel)) setChannel('linkedin_message');
  };

  const isNote = channel === 'connection_note';
  const overLimit = isNote && gen.draft.length > CONNECTION_NOTE_LIMIT;
  const mailto = channel === 'email' ? buildMailto(email, gen.draft) : undefined;

  const copy = async () => {
    if (!gen.draft || overLimit) return;
    await navigator.clipboard.writeText(gen.draft);
    setCopied(true);
    setTimeout(() => setCopied(false), COPY_FEEDBACK_MS);
  };

  const save = () => {
    const draft = gen.draft.trim();
    const name = personName.trim();
    if (!name || !draft || overLimit) return;
    // Dedup within THIS purpose only: re-saving the same person for the same kind of
    // message updates that row; a different purpose (or a referral) is a different row.
    const existing = outreach.find(
      (c) => c.purpose === purpose && c.personName.trim().toLowerCase() === name.toLowerCase()
    );
    upsert.mutate(
      {
        // On update, carry the id and the other channels' drafts so the full-row
        // overwrite doesn't blank them; the current channel's field is set last.
        ...(existing
          ? {
              id: existing.id,
              emailDraft: existing.emailDraft,
              messageDraft: existing.messageDraft,
              inviteNoteDraft: existing.inviteNoteDraft,
            }
          : {}),
        jobUrl: job.url,
        companyName: job.company,
        personName: name,
        personRole: personRole.trim() || undefined,
        linkedinUrl: linkedinUrl.trim() || undefined,
        notes: notes.trim() || undefined,
        channel,
        status: 'draft',
        // Explicit: an omitted purpose would be a silent default.
        purpose,
        [draftField(channel)]: draft,
      },
      {
        onSuccess: () => {
          setSaved(true);
          setTimeout(() => setSaved(false), TOOLTIP_HIDE_MS);
          setPersonName('');
          setPersonRole('');
          setEmail('');
          setLinkedinUrl('');
          setNotes('');
          gen.reset();
        },
      }
    );
  };

  const submitImprove = (instruction: string) => {
    const trimmed = instruction.trim();
    if (!trimmed) return;
    void gen.improve(trimmed);
    setImproveInstruction('');
  };

  const canSave = personName.trim().length > 0 && gen.draft.trim().length > 0 && !overLimit;
  const notesKey = purpose === 'thank_you' ? 'notesThankYou' : 'notes';

  return (
    <ModalShell
      open
      onClose={onClose}
      maxWidth="max-w-lg"
      // Second-layer modal opened from the application page — above the default layer (600).
      zIndex={650}
      ariaLabelledby="outreach-modal-title"
      header={
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-clear)] px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Send size={14} className="shrink-0 text-brand-soft" />
              <span
                id="outreach-modal-title"
                className="truncate text-sm font-semibold text-foreground/85"
              >
                {t('autopilot.outreach.title')}
              </span>
            </div>
            <div className="mt-0.5 truncate text-[11px] text-foreground/40">
              {job.title} · {job.company}
            </div>
          </div>
          <Button
            onClick={onClose}
            aria-label={t('autopilot.outreach.close')}
            className="h-auto shrink-0 border-transparent bg-transparent p-0 text-foreground/30 hover:text-foreground/60"
          >
            <X size={16} />
          </Button>
        </div>
      }
    >
      <div className="space-y-4 px-5 py-4">
        <div className="flex items-start gap-2 rounded-lg border border-[var(--border-clear)] bg-card px-3 py-2">
          <ShieldCheck size={13} className="mt-0.5 shrink-0 text-brand-soft" />
          <p className="text-[10px] leading-relaxed text-foreground/55">
            {t('autopilot.outreach.privacy')}
          </p>
        </div>

        {saved && (
          <div
            role="status"
            className="flex items-center gap-2 text-[11px] font-medium text-brand-soft"
          >
            <Check size={13} className="shrink-0" />
            <span>{t('autopilot.outreach.savedAddAnother')}</span>
          </div>
        )}

        <WizardField label={t('autopilot.outreach.purpose.label')}>
          <SegmentedControl<OutreachPurpose>
            variant="grid"
            ariaLabel={t('autopilot.outreach.purpose.label')}
            value={purpose}
            onChange={changePurpose}
            options={PURPOSES.map((p) => ({
              value: p,
              label: t(`autopilot.outreach.purpose.${p}`),
            }))}
          />
        </WizardField>

        <div className="space-y-4">
          <WizardField label={t('autopilot.outreach.personName')} htmlFor="outreach-person-name">
            <Input
              id="outreach-person-name"
              variant="default"
              className="w-full shadow-none"
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
              placeholder={t('autopilot.outreach.personNamePlaceholder')}
            />
          </WizardField>
          <WizardField label={t('autopilot.outreach.personRole')} htmlFor="outreach-person-role">
            <Input
              id="outreach-person-role"
              variant="default"
              className="w-full shadow-none"
              value={personRole}
              onChange={(e) => setPersonRole(e.target.value)}
              placeholder={t('autopilot.outreach.personRolePlaceholder')}
            />
          </WizardField>
          <WizardField label={t('autopilot.outreach.email')} htmlFor="outreach-email">
            <Input
              id="outreach-email"
              type="email"
              variant="default"
              className="w-full shadow-none"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('autopilot.outreach.emailPlaceholder')}
            />
          </WizardField>
          <WizardField label={t('autopilot.outreach.linkedinUrl')} htmlFor="outreach-linkedin">
            <Input
              id="outreach-linkedin"
              variant="default"
              className="w-full shadow-none"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              placeholder={t('autopilot.outreach.linkedinUrlPlaceholder')}
            />
          </WizardField>
          <WizardField label={t(`autopilot.outreach.${notesKey}`)} htmlFor="outreach-notes">
            <TextArea
              id="outreach-notes"
              variant="default"
              className="w-full shadow-none"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder={t(`autopilot.outreach.${notesKey}Placeholder`)}
            />
          </WizardField>
        </div>

        <WizardField label={t('autopilot.referral.channel.label')}>
          <SegmentedControl<ReferralChannel>
            variant="grid"
            ariaLabel={t('autopilot.referral.channel.label')}
            value={channel}
            onChange={setChannel}
            options={channels.map((c) => ({
              value: c,
              label: t(`autopilot.referral.channel.${c}`),
            }))}
          />
        </WizardField>

        <ModelSelector />

        <div className="space-y-2">
          {gen.generating && (
            <Button
              variant="glass"
              onClick={() => gen.abort()}
              className="w-full justify-center border-red-400/20 text-red-300/80 hover:text-red-200"
            >
              {t('autopilot.referral.cancel')}
            </Button>
          )}
          <Button
            variant="primary"
            loading={gen.generating}
            disabled={!gen.canGenerate}
            onClick={() => void gen.generate()}
            className="w-full justify-center"
          >
            {!gen.generating && <Sparkles size={13} />}
            {gen.generating ? t('autopilot.referral.generating') : t('autopilot.referral.generate')}
          </Button>
          {!canUse && (
            <p className="text-[11px] text-amber-300/70">
              {reason === 'addApiKey'
                ? t('autopilot.apply.addApiKey')
                : reason === 'installCli'
                  ? t('autopilot.apply.installCli')
                  : t('autopilot.apply.selectModel')}
            </p>
          )}
          {gen.error && <p className="text-[11px] text-red-300/80">{gen.error}</p>}
        </div>

        {(gen.draft || gen.generating) && (
          <ReferralDraftOutput
            gen={gen}
            extraActions={
              mailto && (
                <Button
                  variant="glass"
                  disabled={gen.generating}
                  onClick={() => window.open(mailto, '_blank')}
                >
                  <Mail size={12} />
                  {t('autopilot.outreach.mailto')}
                </Button>
              )
            }
            isNote={isNote}
            overLimit={overLimit}
            copied={copied}
            onCopy={() => void copy()}
            saved={saved}
            saving={upsert.isPending}
            canSave={canSave}
            onSave={save}
            improveInstruction={improveInstruction}
            onImproveInstructionChange={setImproveInstruction}
            onImprove={submitImprove}
          />
        )}

        <ReferralList
          contacts={outreach}
          title={t('autopilot.outreach.savedTitle')}
          deleteConfirmTitle={t('autopilot.outreach.deleteConfirmTitle')}
          deleteConfirmDescription={t('autopilot.outreach.deleteConfirmDesc')}
          purposeLabel={(p) => (isOutreach(p) ? t(`autopilot.outreach.purpose.${p}`) : p)}
        />
      </div>
    </ModalShell>
  );
}
