import { ArrowRight, RotateCcw } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { type ReactNode, useState } from 'react';

import { useTranslation } from '@ajh/translations';
import { Button, ErrorState } from '@ajh/ui';

import { PageTransition } from '@/components/layout/PageTransition';
import { AiSetupHint } from '@/components/ui/AiSetupHint';
import { ModelSelector } from '@/components/ui/ModelSelector';
import { OutputPanelDone } from '@/features/ai-generate/components/OutputPanelDone';
import { OutputPanelGenerating } from '@/features/ai-generate/components/OutputPanelGenerating';
import { useResumeExportPath } from '@/hooks/use-resume-export-path';
import {
  buildFilename,
  exportDOCX,
  exportPDF,
  exportTXT,
  shouldClearAtsMode,
  type TemplateId,
} from '@/lib/generate';
import { COPY_FEEDBACK_LONG_MS } from '@/lib/timings';
import type { ResumeBuilderStage } from '@/store/session-store';

import { useResumeBuilder } from '../../hooks/useResumeBuilder';
import { BuilderWizard } from '../BuilderWizard';
import { LinkedInProfileCard } from '../LinkedInProfileCard';

export function ResumeBuilderPage() {
  const { t } = useTranslation();
  const {
    language,
    locale,
    templateId,
    atsMode,
    stage,
    output,
    setResumeBuilder,
    meta,
    canUseAI,
    aiReason,
    isComplete,
    isGenerating,
    streamBuffer,
    thinkingBuffer,
    modelLoading,
    tokenCount,
    tokenStartMs,
    error,
    synthesize,
    tailorToJob,
    reset,
  } = useResumeBuilder();

  const [copied, setCopied] = useState(false);

  const onLanguageChange = (lng: string) => setResumeBuilder({ language: lng, locale: lng });
  // The builder produces a résumé and nothing else, so no cover letter can be
  // reading atsMode here — the helper's default (`letterAtsApplies = false`) is
  // the whole story, and an ATS-tier template still clears the flag.
  const onTemplateChange = (id: TemplateId) =>
    setResumeBuilder(
      shouldClearAtsMode(id) ? { templateId: id, atsMode: false } : { templateId: id }
    );
  const onAtsModeChange = (enabled: boolean) => setResumeBuilder({ atsMode: enabled });

  const copyOutput = async () => {
    if (isGenerating || !output) return;
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), COPY_FEEDBACK_LONG_MS);
  };

  const { path: atsViewPath, track: trackResumeExport } = useResumeExportPath();

  const doExport = async (fmt: 'pdf' | 'docx' | 'txt') => {
    if (isGenerating || !output) return;
    const name = buildFilename(meta, 'resume', fmt);
    await trackResumeExport(true, async () => {
      if (fmt === 'pdf')
        return exportPDF(output, name, 'resume', meta, templateId, atsMode, locale);
      if (fmt === 'docx')
        return exportDOCX(output, name, 'resume', meta, templateId, atsMode, locale);
      exportTXT(output, name);
    });
  };

  const stageRegistry: Record<ResumeBuilderStage, () => ReactNode> = {
    interview: () => (
      <BuilderWizard
        key="wizard"
        language={language}
        templateId={templateId}
        atsMode={atsMode}
        isComplete={isComplete}
        canUseAI={canUseAI}
        isGenerating={isGenerating}
        onLanguageChange={onLanguageChange}
        onTemplateChange={onTemplateChange}
        onAtsModeChange={onAtsModeChange}
        onGenerate={() => void synthesize()}
      />
    ),
    generating: () => (
      <OutputPanelGenerating
        key="generating"
        stageLabel={t('build.wizard.generating')}
        streamBuffer={streamBuffer}
        activeOut="resume"
        thinkingBuffer={thinkingBuffer}
        modelLoading={modelLoading}
        tokenCount={tokenCount}
        tokenStartMs={tokenStartMs}
      />
    ),
    done: () => (
      <div key="done" className="flex flex-1 flex-col overflow-hidden">
        <OutputPanelDone
          resumeOut={output}
          coverOut=""
          activeOut="resume"
          meta={meta}
          mode="ats"
          templateId={templateId}
          atsMode={atsMode}
          locale={locale}
          onActiveOutChange={() => {}}
          onCopy={() => void copyOutput()}
          onExport={doExport}
          atsViewPath={atsViewPath}
          onOutputChange={(value) => setResumeBuilder({ output: value })}
          onRegenerate={() => void synthesize()}
          copied={copied}
          isGenerating={isGenerating}
          generatingDoc={null}
        />
        <div className="shrink-0 flex items-center justify-end gap-2 border-t border-[var(--border-soft)] px-8 py-3">
          <Button onClick={reset} variant="ghost" className="gap-1.5">
            <RotateCcw size={14} />
            {t('build.output.startOver')}
          </Button>
          <Button onClick={tailorToJob} variant="glass" className="gap-1.5">
            {t('build.output.tailor')}
            <ArrowRight size={14} />
          </Button>
        </div>
      </div>
    ),
  };

  return (
    <PageTransition className="h-full overflow-hidden">
      <div className="mx-auto flex h-full w-full max-w-6xl flex-col 2xl:max-w-7xl">
        {/* Header: title + model picker */}
        <div className="shrink-0 flex items-center justify-between gap-4 border-b border-[var(--border-soft)] px-8 py-4">
          <div>
            <h1 className="text-sm font-semibold text-foreground/90">{t('build.title')}</h1>
            <p className="text-xs text-foreground/40">{t('build.subtitle')}</p>
          </div>
          <div className="flex items-center gap-3">
            <AiSetupHint show={!canUseAI} reason={aiReason} />
            <ModelSelector />
          </div>
        </div>

        <div className="flex flex-1 flex-col overflow-hidden">
          <AnimatePresence mode="wait">{stageRegistry[stage]()}</AnimatePresence>

          {error && (
            <div className="shrink-0 mx-6 mb-4">
              <ErrorState
                title={t('build.toast.failed')}
                description={error}
                onRetry={() => void synthesize()}
                className="rounded-xl border border-red-400/20 bg-red-400/5 py-6"
              />
            </div>
          )}
        </div>
        <LinkedInProfileCard />
      </div>
    </PageTransition>
  );
}
