import { HandEditNudge } from '@/components/generation/HandEditNudge';
import { MissingMetricsCard } from '@/components/generation/MissingMetricsCard';
import type { QualityReport } from '@/lib/generate';

/** Post-generation notes under the toolbar: the hand-edit nudge and the missing-metrics card. */
export function ReportNotices({
  report,
  isResume,
}: {
  report: QualityReport | null | undefined;
  isResume: boolean;
}) {
  return (
    <>
      {report && <HandEditNudge key={report.generatedAt} className="mx-6 mt-3" />}
      <MissingMetricsCard
        report={report}
        docKind={isResume ? 'resume' : 'coverLetter'}
        className="mx-6 mt-3"
      />
    </>
  );
}
