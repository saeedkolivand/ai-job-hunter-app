import { ChevronDown, ChevronUp, Loader2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';

import { parseLinkedInProfile } from '@ajh/prompts/generate';
import { useTranslation } from '@ajh/translations';
import { Button, ErrorState, GlassCard, Input, StreamingText } from '@ajh/ui';

import { useCanUseAI, useSelectedModel } from '@/components/ui/ModelSelector';
import { ROUTES } from '@/constants/routes';
import { useDefaultResume } from '@/hooks/useDefaultResumeId';
import { useDocumentText } from '@/services';

import { CurrentProfileField } from './CurrentProfileField';
import { SuggestionSections } from './SuggestionSections';
import { useLinkedInProfile } from './useLinkedInProfile';

/**
 * "LinkedIn profile" card (#1589): suggests a headline, About section and
 * per-role bullets for the user's OWN profile from their default résumé, a
 * target role and their current LinkedIn text. Copy-only, session-only; the run
 * survives navigation via the session store (see `useLinkedInProfile`).
 */
export function LinkedInProfileCard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const model = useSelectedModel();
  const { canUse } = useCanUseAI();
  const [open, setOpen] = useState(false);

  const defaultResume = useDefaultResume();
  const resumeText = useDocumentText(defaultResume?.id ?? null).data ?? '';
  const gen = useLinkedInProfile({
    resumeId: defaultResume?.id ?? '',
    resume: resumeText,
    model,
    canUse,
  });
  const parsed = parseLinkedInProfile(gen.raw);
  const hasSections = !!(parsed.headline || parsed.about || parsed.roles.length);

  return (
    <GlassCard className="mx-6 mb-4 shrink-0">
      <Button
        variant="ghost"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={open ? 'linkedin-profile-body' : undefined}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-sm font-semibold"
      >
        <span className="flex items-center gap-2">
          {gen.generating ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
          {t('build.linkedin.title')}
        </span>
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </Button>
      {open && (
        <div
          id="linkedin-profile-body"
          className="max-h-[50vh] space-y-4 overflow-y-auto border-t border-[var(--border-soft)] px-4 py-4"
        >
          <p className="text-xs text-foreground/50">{t('build.linkedin.subtitle')}</p>
          {!defaultResume ? (
            <div className="space-y-2">
              <p className="text-sm text-foreground/70">{t('build.linkedin.noResume')}</p>
              <Button variant="glass" onClick={() => void navigate({ to: ROUTES.RESUMES })}>
                {t('build.linkedin.setResume')}
              </Button>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <label
                  htmlFor="linkedin-target-role"
                  className="text-xs font-medium text-foreground/70"
                >
                  {t('build.linkedin.targetRole')}
                </label>
                <Input
                  id="linkedin-target-role"
                  value={gen.targetRole}
                  onChange={(e) => gen.setTargetRole(e.target.value)}
                  placeholder={t('build.linkedin.targetRolePlaceholder')}
                />
              </div>
              <CurrentProfileField value={gen.currentProfile} onChange={gen.setCurrentProfile} />
              <div className="flex items-center gap-2">
                <Button
                  variant="primary"
                  disabled={!gen.canGenerate}
                  onClick={() => void gen.generate()}
                >
                  {t('build.linkedin.generate')}
                </Button>
                {gen.generating && (
                  <Button variant="ghost" onClick={gen.abort}>
                    {t('build.linkedin.stop')}
                  </Button>
                )}
              </div>
              {gen.error && (
                <ErrorState title={t('build.linkedin.failed')} description={gen.error} />
              )}
              {gen.generating && !hasSections && (
                <StreamingText text={gen.raw} isStreaming autoScroll={false} />
              )}
              {(hasSections || (!gen.generating && gen.raw.trim() !== '')) && (
                <SuggestionSections parsed={parsed} raw={gen.generating ? '' : gen.raw} />
              )}
            </>
          )}
        </div>
      )}
    </GlassCard>
  );
}
