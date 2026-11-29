import type { AiGenerationRecord, Application } from '@ajh/shared';
import { useTranslation } from '@ajh/translations';

import { useCanUseAI, useSelectedModel } from '@/components/ui/ModelSelector';
import {
  ApplicationQuestionsModal,
  useApplicationAnswers,
} from '@/features/documents/components/TailorFlow/assistants';

import { useDetailAssistantInputs } from './application-job';
import { BriefTab } from './BriefTab';
import { InterviewPrepTab } from './InterviewPrepTab';
import { ToolCards, type ToolCardSpec, useOpenTool } from './ToolCards';

type PrepareTool = 'interview' | 'brief' | 'questions';

interface Props {
  application: Application;
  matchingGenerations: AiGenerationRecord[];
}

/**
 * Prepare tab — three tools, one open at a time. Interview questions and the company
 * brief render their existing tab content below the cards; Application questions opens
 * its existing modal, fed by the same hook TailorFlow uses (mounted here, so the tailoring
 * flow is not needed and the picks/answers survive closing the modal).
 */
export function PrepareTab({ application, matchingGenerations }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useOpenTool<PrepareTool>();
  const model = useSelectedModel();
  const { canUse } = useCanUseAI();
  const saved = matchingGenerations[0];
  const { resume, jobDesc, hasDesc, researchCompany } = useDetailAssistantInputs(
    application,
    matchingGenerations
  );

  const questions = useApplicationAnswers({
    resume,
    jobDesc,
    model,
    researchCompany,
    canUse,
    hasDesc,
    jobUrl: application.jobUrl,
    board: application.board ?? '',
    salaryMin: application.salaryMin,
    salaryMax: application.salaryMax,
    salaryCurrency: application.salaryCurrency,
  });

  const cards: ToolCardSpec<PrepareTool>[] = [
    {
      key: 'interview',
      title: t('applications.detail.tools.prepare.interview.title'),
      desc: t('applications.detail.tools.prepare.interview.desc'),
    },
    {
      key: 'brief',
      title: t('applications.detail.tools.prepare.brief.title'),
      desc: t('applications.detail.tools.prepare.brief.desc'),
    },
    {
      key: 'questions',
      title: t('applications.detail.tools.prepare.questions.title'),
      desc: t('applications.detail.tools.prepare.questions.desc'),
      count: questions.selected.size + questions.custom.length,
    },
  ];

  const toggle = (key: PrepareTool) => setOpen(open === key ? null : key);

  return (
    <div className="h-full space-y-5 overflow-y-auto px-6 py-5">
      <ToolCards cards={cards} open={open} onToggle={toggle} />
      {open === 'interview' && (
        <InterviewPrepTab application={application} matchingGenerations={matchingGenerations} />
      )}
      {open === 'brief' && <BriefTab application={application} />}
      {open === 'questions' && (
        <ApplicationQuestionsModal
          {...questions}
          model={model}
          locale={saved?.targetLanguage || 'en'}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}
