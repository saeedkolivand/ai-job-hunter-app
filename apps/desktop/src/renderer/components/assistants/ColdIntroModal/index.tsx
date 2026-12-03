import { Mail, Send, Sparkles, X } from 'lucide-react';

import { TEST_IDS } from '@ajh/test-ids';
import { Button, Dropdown, ModalShell } from '@ajh/ui';

import { WizardField } from '@/components/generation/WizardField';
import { AiSetupHint } from '@/components/ui/AiSetupHint';
import { ModelSelector } from '@/components/ui/ModelSelector';

import { ReferralDraftOutput } from '../ReferralModal/ReferralDraftOutput';
import { ReferralList } from '../ReferralModal/ReferralList';
import { useColdIntro } from './useColdIntro';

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

/**
 * Cold-intro email to a saved company contact (#1624): no job posting, the company's research
 * brief as context, written in the company site's language unless overridden. Saved on the
 * referral store as `cold_intro` (empty `jobUrl`); the row's `recipientEmail` is the recipient,
 * which with the company identifies it, so re-saving updates the same row.
 */
export function ColdIntroModal({ company, recipient, onClose }: Props) {
  const {
    t,
    email,
    existing,
    research,
    brief,
    language,
    languageOptions,
    setOverride,
    canUse,
    reason,
    gen,
    mailto,
    canSave,
    saving,
    save,
    copied,
    copy,
    saved,
    improveInstruction,
    setImproveInstruction,
    submitImprove,
  } = useColdIntro(company, recipient);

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
            options={languageOptions}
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
          <AiSetupHint show={!canUse && !!reason} reason={reason} />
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
