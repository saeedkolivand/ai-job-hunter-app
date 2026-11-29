/**
 * GenerationOutput — quality badge (seeded report + staleness); the Match chip + Score panel live in scorePanel.test.tsx.
 * Mocks, props builder and helpers live in `harness.tsx` (see its header).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { hashText, type QualityReport } from '@/lib/generate';

import { renderOutput, resetHarness } from './harness';

beforeEach(resetHarness);

describe('GenerationOutput', () => {
  // ── Quality badge — cold-hydrated report + staleness (Phase-1 finding #3) ────
  // `output` (the doc GenerationOutput actually renders) is what a cold-entry
  // hydration seeds into the session's resumeOut/coverOut from a persisted
  // record's `resumeText`/`coverLetterText` — the same string a real
  // `parseQualityReport(seedGeneration.qualityReport)` was hashed against at
  // save time. This exercises the REAL QualityBadge (no stub), the level the
  // staleness comparison actually renders at.
  describe('quality badge — seeded report + staleness', () => {
    const OUTPUT = 'Generated resume content'; // matches makeProps()'s default `output`
    const PAYLOAD = {
      ok: true,
      issues: [],
      metrics: {
        keywordCoverage: 80,
        topRequirementHits: 1,
        duplicateRatio: 0,
        rolesSource: 1,
        rolesOutput: 1,
      },
    };
    const REPORT: QualityReport = {
      schemaVersion: 2,
      pipeline: 'fast',
      generatedAt: 1,
      resume: { report: PAYLOAD, sourceTextHash: hashText(OUTPUT) },
    };
    const STALE: QualityReport = {
      ...REPORT,
      resume: { report: PAYLOAD, sourceTextHash: hashText('DIFFERENT') },
    };

    it('renders the badge for a seeded, unedited report (hash matches — not stale)', () => {
      renderOutput({ report: REPORT });
      expect(screen.getByRole('button', { name: /quality\.badge\.clean/ })).toBeInTheDocument();
    });

    it('renders the stale state once the hash no longer matches (edited since hydration)', () => {
      renderOutput({ report: STALE });
      expect(screen.getByRole('button', { name: /quality\.badge\.stale/ })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /quality\.badge\.clean/ })).toBeNull();
    });

    it('renders nothing when there is no report yet', () => {
      renderOutput({ report: null });
      expect(screen.queryByRole('button', { name: /quality\.badge/ })).toBeNull();
    });

    // This is the ONE surface with inline editing, so it is the only one whose
    // badge can go stale mid-session — it must also offer the way back out.
    it('offers Re-check in the panel when the host wires it', async () => {
      const user = userEvent.setup();
      const onRecheck = vi.fn();
      renderOutput({ report: STALE, onRecheck });

      await user.click(screen.getByRole('button', { name: /quality\.badge\.stale/ }));
      await user.click(screen.getByRole('button', { name: /quality\.panel\.recheck/ }));
      expect(onRecheck).toHaveBeenCalledTimes(1);
    });

    it('hides Re-check when the host cannot supply it', async () => {
      const user = userEvent.setup();
      renderOutput({ report: STALE });

      await user.click(screen.getByRole('button', { name: /quality\.badge\.stale/ }));
      expect(screen.queryByRole('button', { name: /quality\.panel\.recheck/ })).toBeNull();
    });
  });
});
