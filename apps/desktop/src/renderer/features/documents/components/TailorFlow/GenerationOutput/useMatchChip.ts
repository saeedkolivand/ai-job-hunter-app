import { useTranslation } from '@ajh/translations';

import { useJobAdTextMatchScore } from '@/services';

import { hasScoreCoverage, isMeasured, useCliAgentEgressNotice } from '../MatchScoreMetric';

/**
 * Match-chip label for the results toolbar, from the SAME query (and cache entry)
 * `GenerationScoreStrip` reads, so the chip never double-fetches. On the résumé tab the
 * chip is ALWAYS present (null only off that tab) so the Score panel — and its Retry — is
 * reachable in every state: measured, scoring, failed, or not scored. `egressNotice`
 * carries the CLI-agent disclosure the closed Score panel would otherwise hide.
 */
export function useMatchChip(resumeId: string | undefined, jobDesc: string, enabled: boolean) {
  const { t } = useTranslation();
  const egress = useCliAgentEgressNotice();
  const scoreText = jobDesc.trim();
  const active = enabled && !!resumeId && !!scoreText;
  const {
    data: score,
    isLoading,
    isError,
  } = useJobAdTextMatchScore(resumeId ?? null, scoreText, active);
  let label: string | null = null;
  if (enabled) {
    if (!active) label = t('autopilot.apply.toolbar.matchNeutral');
    else if (isLoading) label = t('autopilot.apply.toolbar.matchLoading');
    else if (isError || (score && !isMeasured(score)))
      label = t('autopilot.apply.toolbar.matchFailed');
    else if (hasScoreCoverage(score))
      label = t('autopilot.apply.toolbar.matchChip', {
        score: Math.round(score.ats),
        count: score.gaps.length,
      });
    else label = t('autopilot.apply.toolbar.matchNeutral');
  }
  return { label, egressNotice: active ? egress : null };
}
