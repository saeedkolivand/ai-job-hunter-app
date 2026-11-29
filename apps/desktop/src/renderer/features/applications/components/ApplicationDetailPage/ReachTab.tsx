import type { AiGenerationRecord, Application } from '@ajh/shared';
import { useTranslation } from '@ajh/translations';

import {
  OutreachModal,
  ReferralModal,
} from '@/features/documents/components/TailorFlow/assistants';

import { useDetailAssistantInputs } from './application-job';
import { ApplyByEmailTab } from './ApplyByEmailTab';
import { ToolCards, type ToolCardSpec, type ToolRequest, useOpenTool } from './ToolCards';

export type ReachTool = 'email' | 'referral' | 'outreach';

interface Props {
  application: Application;
  matchingGenerations: AiGenerationRecord[];
  /** Open a tool on arrival (the header's Next step). */
  request?: ToolRequest<ReachTool>;
}

/**
 * Reach out tab — Apply by email renders inline; the referral and outreach helpers open
 * their existing modals directly from here, with the tailoring flow NOT mounted (they only
 * need the job, the résumé text and the job description).
 */
export function ReachTab({ application, matchingGenerations, request }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useOpenTool<ReachTool>(request);
  const { job, resume, jobDesc } = useDetailAssistantInputs(application, matchingGenerations);
  // Saved contacts and the session draft are keyed by job URL, so a URL-less application
  // would share one '' bucket with every other: no Referral or Outreach there.
  const noUrl = application.jobUrl.trim() === '';

  const cards: ToolCardSpec<ReachTool>[] = [
    {
      key: 'email',
      title: t('applications.detail.tools.reach.email.title'),
      desc: t('applications.detail.tools.reach.email.desc'),
    },
    {
      key: 'referral',
      title: t('applications.detail.tools.reach.referral.title'),
      desc: t('applications.detail.tools.reach.referral.desc'),
      disabled: noUrl,
      hint: t('applications.detail.tools.reach.referral.needsJobUrl'),
    },
    {
      key: 'outreach',
      title: t('applications.detail.tools.reach.outreach.title'),
      desc: t('applications.detail.tools.reach.outreach.desc'),
      disabled: noUrl,
      hint: t('autopilot.outreach.needsJobUrl'),
    },
  ];

  const toggle = (key: ReachTool) => setOpen(open === key ? null : key);

  return (
    <div className="h-full space-y-5 overflow-y-auto px-6 py-5">
      <ToolCards cards={cards} open={open} onToggle={toggle} />
      {open === 'email' && (
        <ApplyByEmailTab application={application} matchingGenerations={matchingGenerations} />
      )}
      {open === 'referral' && (
        <ReferralModal job={job} resume={resume} onClose={() => setOpen(null)} />
      )}
      {open === 'outreach' && (
        <OutreachModal
          job={job}
          resume={resume}
          appliedAt={application.appliedAt}
          jobDesc={jobDesc}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}
