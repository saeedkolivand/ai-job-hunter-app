/**
 * Page-render entry for the ApplicationDetailPage suites. It registers every
 * `vi.mock` the page graph needs (hoisted above the `./index` import below), so
 * a suite must import the page FROM HERE, never from `./index`. The controllable
 * state the mocks read lives in ./test-support.
 */

import { beforeEach, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

import type { Application, StatusEvent } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import type * as AjhUi from '@ajh/ui';

import type * as Assistants from '@/components/assistants';

import { ApplicationDetailPage as PageUnderTest } from './index';
import {
  makeApp,
  mockAcceptStatusEventMutate,
  mockImportJobUrlMutate,
  mockNavigate,
  mockNotify,
  mockRejectStatusEventMutate,
  mockRemoveMutateAsync,
  mockSeedFollowUp,
  mockSessionState,
  mockSetStatusMutate,
  mockUpdateApplicationMutate,
  mockUseAiGenerations,
  mockUseApplication,
  resetMocks,
  setLoaded,
  state,
} from './test-support';

beforeEach(resetMocks);

/** The page under test — a wrapper, so the (mock-hoisted) import is read at render time. */
export const ApplicationDetailPage = () => <PageUnderTest />;

vi.mock('@ajh/translations', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

// Everything real except useNotification (no provider in this tree; the
// timeline's accept/reject toasts need a controllable spy).
vi.mock('@ajh/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof AjhUi>()),
  useNotification: () => mockNotify,
}));

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => mockNavigate }));

vi.mock('@/routes/applications.$id', () => ({
  Route: {
    useParams: () => ({ id: 'app-1' }),
    useSearch: () => ({ tab: state.tab, from: state.from }),
  },
}));

vi.mock('./seed-follow-up', () => ({
  seedFollowUpOutreach: (url: string) => mockSeedFollowUp(url),
}));

vi.mock('@/store/session-store', () => ({
  useSessionStore: (selector?: (s: typeof mockSessionState) => unknown) =>
    selector ? selector(mockSessionState) : mockSessionState,
}));

vi.mock('@/hooks/use-format-relative-time', () => ({ useFormatRelativeTime: () => () => '' }));

vi.mock('@/features/documents/components/TailorFlow', () => ({
  // Surface the injected seedGeneration id so we can assert DocumentsTab wires the
  // latest matching record (cold-entry hydration source). Also surface
  // `persistence.runId`/`runJobId` (F2 regression) — the self-describing-read
  // gate DocumentsTab applies to `applicationApply.applyRun`.
  TailorFlow: ({
    seedGeneration,
    onJobDescChange,
    persistence,
    resumeDocId,
  }: {
    seedGeneration?: { id: string };
    onJobDescChange?: (text: string) => void;
    persistence?: {
      runId: string | null;
      runJobId: string | null;
      wizardForm?: { resumeDocId?: string } | null;
    };
    resumeDocId?: string;
  }) => {
    state.capturedOnJobDescChange = onJobDescChange;
    return (
      <div
        data-testid={TEST_IDS.documents.tailorFlow}
        data-seedgenid={seedGeneration?.id ?? ''}
        data-runid={persistence?.runId ?? ''}
        data-runjobid={persistence?.runJobId ?? ''}
        data-resumedocid={resumeDocId ?? ''}
        // The PERSISTED form's id, distinct from the freshly-seeded prop above —
        // this is the one a deleted résumé can leave dangling.
        data-formdocid={persistence?.wizardForm?.resumeDocId ?? ''}
      />
    );
  },
}));

// The Prepare / Reach out assistants, stubbed to deterministic markers (no QueryClient /
// AppClientProvider tree); `state.assistantProps` records what each modal was mounted with.
vi.mock('@/components/assistants', async (importOriginal) => ({
  ...(await importOriginal<typeof Assistants>()),
  useApplicationAnswers: (params: unknown) => {
    state.assistantProps.answers = params;
    return { selected: new Set<string>(), custom: [] };
  },
  ApplicationQuestionsModal: ({ onClose }: { onClose: () => void }) => (
    <div data-testid="questions-modal" data-hasclose={String(typeof onClose === 'function')} />
  ),
  ReferralModal: (props: { job: { url: string }; resume: string; onClose: () => void }) => {
    state.assistantProps.referral = props;
    return <div data-testid="referral-modal" />;
  },
  OutreachModal: (props: { job: { url: string }; resume: string; onClose: () => void }) => {
    state.assistantProps.outreach = props;
    return <div data-testid="outreach-modal" />;
  },
}));

vi.mock('@/components/ui/ModelSelector', () => ({
  useSelectedModel: () => 'test-model',
  useCanUseAI: () => ({ canUse: true, reason: '' }),
}));

vi.mock('@/features/documents/components/GenerationCard', () => ({
  GenerationCard: ({ gen }: { gen: { id: string } }) => (
    <div data-testid={TEST_IDS.documents.generationCard} data-genid={gen.id} />
  ),
}));

vi.mock('@/services', () => ({
  useApplication: () => mockUseApplication(),
  useSetApplicationStatus: () => ({
    mutate: mockSetStatusMutate,
    isPending: state.setStatusPending,
  }),
  useUpdateApplication: () => ({ mutate: mockUpdateApplicationMutate, isPending: false }),
  useOpenExternal: () => ({ mutate: vi.fn() }),
  useRemoveApplication: () => ({ mutateAsync: mockRemoveMutateAsync, isPending: false }),
  useAcceptStatusEvent: () => ({ mutate: mockAcceptStatusEventMutate }),
  useRejectStatusEvent: () => ({ mutate: mockRejectStatusEventMutate }),
  useDocuments: () => ({ data: state.docsData, isLoading: false }),
  useDocumentText: () => ({ data: state.documentText, isLoading: state.textLoading }),
  useJobResumePick: () => ({ data: state.pick, isLoading: state.pickLoading }),
  useImportJobUrl: () => ({
    mutate: mockImportJobUrlMutate,
    isPending: false,
    isError: state.importIsError,
  }),
  useActiveModelCapabilities: () => ({
    data: { supportsWebSearch: state.supportsWebSearch },
    isSuccess: true,
  }),
  useResolveJobUrl: () => ({
    data: state.resolvedDescription ? { description: state.resolvedDescription } : undefined,
    isFetching: state.resolveFetching,
    isError: false,
    isFetched: false,
    refetch: vi.fn(),
  }),
}));

vi.mock('@/services/use-ai-generations', () => ({
  useAiGenerations: () => mockUseAiGenerations(),
}));

/** Render the page for `makeApp(overrides)` with no generations. */
export function renderLoaded(overrides: Partial<Application> = {}) {
  const app = makeApp(overrides);
  setLoaded(app);
  const { rerender } = render(<ApplicationDetailPage />);
  return Object.assign(app, { rerender: () => rerender(<ApplicationDetailPage />) });
}

/** Open the Overview with `events` and expand "See full timeline" (default: a plain `makeApp`). */
export function renderTimeline(events: StatusEvent[], appOverrides: Partial<Application> = {}) {
  state.tab = 'overview';
  setLoaded(makeApp(appOverrides), events);
  const result = render(<ApplicationDetailPage />);
  // An unconfirmed event opens the timeline by itself; otherwise expand it.
  const toggle = screen.queryByRole('button', { name: 'applications.detail.overview.seeTimeline' });
  if (toggle) fireEvent.click(toggle);
  return result;
}
