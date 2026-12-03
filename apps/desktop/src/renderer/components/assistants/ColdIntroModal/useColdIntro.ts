import { useState } from 'react';

import { detectLanguages } from '@ajh/shared/language-detection';
import { useTranslation } from '@ajh/translations';
import { useNotification } from '@ajh/ui';

import { useCanUseAI, useSelectedModel } from '@/components/ui/ModelSelector';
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
import type { ColdIntroRecipient } from './index';

const isLangCode = (c?: string | null): c is string => !!c && /^[a-z]{2,3}$/.test(c);

/** Controller for ColdIntroModal: queries, saved-row match, language, generation, persistence. */
export function useColdIntro(company: { id: number; name: string }, recipient: ColdIntroRecipient) {
  const { t, i18n } = useTranslation();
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
  const defaultLanguage = [siteLanguage, resumeLanguage].find(isLangCode) ?? 'en';
  const language = override ?? defaultLanguage;
  const brief = research.data?.brief ?? null;

  const languageOptions = OUTPUT_LANGUAGES.map((l) => ({ value: l.code, label: l.endonym }));
  // A site language outside the shared list is offered in this modal only.
  if (!OUTPUT_LANGUAGES.some((l) => l.code === defaultLanguage)) {
    const label = new Intl.DisplayNames([i18n?.language ?? 'en'], { type: 'language' }).of(
      defaultLanguage
    );
    languageOptions.push({ value: defaultLanguage, label: label ?? defaultLanguage });
  }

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
        // Spread the stored row first: the upsert is a full-row write.
        ...existing,
        jobUrl: '',
        companyName: company.name,
        personName: recipient.name,
        personRole: recipient.role || existing?.personRole || undefined,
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

  return {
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
  };
}
