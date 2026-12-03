import { Mail, Send, Sparkles, X } from 'lucide-react';
import { useState } from 'react';

import { detectLanguages } from '@ajh/shared/language-detection';
import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { Button, Dropdown, ModalShell, useNotification } from '@ajh/ui';

import { WizardField } from '@/components/generation/WizardField';
import { ModelSelector, useCanUseAI, useSelectedModel } from '@/components/ui/ModelSelector';
import { useDefaultResumeId } from '@/hooks/useDefaultResumeId';
import { OUTPUT_LANGUAGES } from '@/lib/generate';
import { COPY_FEEDBACK_MS, TOOLTIP_HIDE_MS } from '@/lib/timings';
import {
  useAllReferrals,
  useCompanyResearch,
  useDocumentText,
  useUpsertReferral,
} from '@/services';

import { buildMailto } from '../OutreachModal/mailto';
import { useOutreachDraft } from '../OutreachModal/useOutreachDraft';
import { ReferralDraftOutput } from '../ReferralModal/ReferralDraftOutput';
import { ReferralList } from '../ReferralModal/ReferralList';

export interface ColdIntroRecipient {
  /** Empty for a generic inbox such as `info@`; the draft then uses a neutral greeting. */
  name: string;
  role: string;
  email: string;
}

interface Props {
  company: { id: number; name: string };
  recipient: ColdIntroRecipient;
  onClose: () => void;
}

const LANGUAGE_OPTIONS = OUTPUT_LANGUAGES.map((l) => ({ value: l.code, label: l.endonym }));
const supported = (code?: string | null) => OUTPUT_LANGUAGES.some((l) => l.code === code);

/**
 * Cold-intro email to a saved company contact (#1624): no job posting, the company's research
 * brief as context, written in the company site's language unless overridden. Saved on the
 * referral store as `cold_intro` (empty `jobUrl`); the row's `recipientEmail` is the recipient,
 * which with the company identifies it, so re-saving updates the same row.
 */
export function ColdIntroModal({ company, recipient, onClose }: Props) {
  const { t } = useTranslation();
  const notify = useNotification();
  const model = useSelectedModel();
  const { canUse, reason } = useCanUseAI();
  const research = useCompanyResearch(company.id);
  const resume = (useDocumentText(useDefaultResumeId()).data ?? '').trim();
  const all = useAllReferrals();
  const upsert = useUpsertReferral();
  const [override, setOverride] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [improveInstruction, setImproveInstruction] = useState('');

  const email = recipient.email.trim();
  const existing = (all.data ?? []).find(
    (r) =>
      r.purpose === 'cold_intro' &&
      r.companyName.toLowerCase() === company.name.toLowerCase() &&
      r.recipientEmail.trim().toLowerCase() === email.toLowerCase()
  );

  const siteLanguage = research.data?.siteLanguage;
  const resumeLanguage = detectLanguages(resume, '').resume;
  const language = override ?? [siteLanguage, resumeLanguage].find(supported) ?? 'en';
  const brief = research.data?.brief ?? null;

  const gen = useOutreachDraft({
    // Per company + recipient: a running draft survives closing the modal or navigating (rule 16).
    jobUrl: `cold:${company.id}:${email.toLowerCase()}`,
    purpose: 'cold_intro',
    personName: recipient.name,
    personRole: recipient.role,
    notes: '',
    companyName: company.name,
    jobTitle: '',
    resume,
    channel: 'email',
    model,
    canUse,
    language,
    nameOptional: true,
    companyResearch: brief
      ? {
          summary: brief.summary,
          products: brief.products,
          techStack: brief.techStack,
          values: brief.values,
          hooks: brief.hooks,
        }
      : undefined,
    seedDraft: existing?.emailDraft,
  });

  const saving = upsert.isPending;
  const canSave = gen.draft.trim().length > 0 && !gen.generating;
  const mailto = buildMailto(email, gen.draft);

  const save = () => {
    if (!canSave || saving) return;
    upsert.mutate(
      {
        ...(existing ? { id: existing.id } : {}),
        jobUrl: '',
        companyName: company.name,
        personName: recipient.name,
        personRole: recipient.role || undefined,
        recipientEmail: email,
        channel: 'email',
        status: existing?.status ?? 'draft',
        purpose: 'cold_intro',
        emailDraft: gen.draft.trim(),
      },
      {
        onSuccess: () => {
          setSaved(true);
          setTimeout(() => setSaved(false), TOOLTIP_HIDE_MS);
        },
        onError: () => notify.error({ message: t('companies.company.coldSaveFailed') }),
      }
    );
  };

  const copy = async () => {
    if (!gen.draft) return;
    await navigator.clipboard.writeText(gen.draft);
    setCopied(true);
    setTimeout(() => setCopied(false), COPY_FEEDBACK_MS);
  };

  const submitImprove = (instruction: string) => {
    const trimmed = instruction.trim();
    if (!trimmed) return;
    void gen.improve(trimmed);
    setImproveInstruction('');
  };

  return (
    <ModalShell
      open
      onClose={onClose}
      maxWidth="max-w-lg"
      ariaLabelledby="cold-intro-modal-title"
      header={
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-clear)] px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Send size={14} className="shrink-0 text-brand-soft" aria-hidden="true" />
              <span
                id="cold-intro-modal-title"
                className="truncate text-sm font-semibold text-foreground/85"
              >
                {t('companies.company.coldTitle')}
              </span>
            </div>
            <div
              data-testid={TEST_IDS.companies.coldIntroRecipient}
              className="mt-0.5 truncate text-[11px] text-foreground/55"
            >
              {[recipient.name || t('companies.company.coldGeneric'), recipient.role, email]
                .filter(Boolean)
                .join(' · ')}
              {' · '}
              {company.name}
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
        {research.isSuccess && !brief && (
          <p
            data-testid={TEST_IDS.companies.coldIntroNoResearch}
            className="text-[11px] text-foreground/55"
          >
            {t('companies.company.coldNoResearch')}
          </p>
        )}

        <WizardField label={t('companies.company.coldLanguage')} htmlFor="cold-intro-language">
          <Dropdown
            id="cold-intro-language"
            value={language}
            onChange={setOverride}
            options={LANGUAGE_OPTIONS}
            size="sm"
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
            disabled={!gen.canGenerate || saving}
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
            isNote={false}
            overLimit={false}
            copied={copied}
            onCopy={() => void copy()}
            saved={saved}
            saving={saving}
            canSave={canSave}
            onSave={save}
            improveInstruction={improveInstruction}
            onImproveInstructionChange={setImproveInstruction}
            onImprove={submitImprove}
          />
        )}

        {existing && (
          <ReferralList
            contacts={[existing]}
            title={t('autopilot.outreach.savedTitle')}
            deleteConfirmTitle={t('autopilot.outreach.deleteConfirmTitle')}
            deleteConfirmDescription={t('autopilot.outreach.deleteConfirmDesc')}
            purposeLabel={() => t('autopilot.outreach.purpose.cold_intro')}
          />
        )}
      </div>
    </ModalShell>
  );
}
