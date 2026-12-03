import type { ResearchWarning } from '@ajh/shared';

/** The translated label (`companies.company.area_<key>`) a quiet failure is reported under. */
export type WarningArea = 'site' | 'brief' | 'fit' | 'wikidata' | 'news' | 'github' | 'jobBoard';

export interface ResearchHints {
  /** No usable AI provider: the brief and the fit are replaced by one hint. */
  noProvider: boolean;
  /** The fit step had no résumé to compare with (only worth saying next to a brief). */
  noResume: boolean;
  /** Distinct areas that failed quietly (one summary line); the hint codes are excluded. */
  failed: WarningArea[];
}

const HINT_CODES = new Set(['briefNoProvider', 'fitNoProvider', 'fitNoResume']);
const PAGE_CODES = new Set([
  'pageFailed',
  'robotsDisallowed',
  'robotsUnreadable',
  'portNotAllowed',
  'timeBudget',
  'invalidWebsite',
]);

function areaOf({ code, source }: ResearchWarning): WarningArea {
  if (code.startsWith('brief')) return 'brief';
  if (code.startsWith('fit')) return 'fit';
  if (PAGE_CODES.has(code)) return 'site';
  if (code === 'ambiguousMatch') return 'wikidata';
  const s = source?.toLowerCase();
  if (s === 'wikidata') return 'wikidata';
  if (s === 'gdelt') return 'news';
  if (s === 'github') return 'github';
  return 'jobBoard';
}

/** Splits the backend warnings into the two hints and the quiet "some sources failed" list. */
export function researchHints(
  warnings: readonly ResearchWarning[],
  hasBrief: boolean
): ResearchHints {
  const codes = new Set(warnings.map((w) => w.code));
  return {
    noProvider: codes.has('briefNoProvider') || codes.has('fitNoProvider'),
    noResume: codes.has('fitNoResume') && hasBrief,
    failed: [...new Set(warnings.filter((w) => !HINT_CODES.has(w.code)).map(areaOf))],
  };
}

/** Number for display in the app's selected language. */
export const formatCount = (n: number, locale?: string): string =>
  new Intl.NumberFormat(locale).format(n);
