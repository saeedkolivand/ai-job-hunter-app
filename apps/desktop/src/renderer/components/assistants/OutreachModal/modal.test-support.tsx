/**
 * Shared mocks for the OutreachModal tests. Unlike the referral tests, the real
 * `useOutreachDraft` hook + session store run here; only the model call
 * (`@/lib/generate`) and the service hooks are replaced. `vi.mock` is hoisted per
 * file, so each test file keeps its own one-line factory that imports this module —
 * which must NEVER import the component under test.
 */
import { vi } from 'vitest';

import type { ReferralContact, ReferralUpsertRequest } from '@ajh/shared/ipc';
import { TEST_IDS } from '@ajh/test-ids';
import type * as AjhUi from '@ajh/ui';

export const mockUpsertMutate =
  vi.fn<(req: ReferralUpsertRequest, opts?: { onSuccess?: () => void }) => void>();
export const mockGenerateOutreach = vi.fn<(p: Record<string, unknown>) => Promise<string>>();
export const mockGenerateOutreachImprove = vi.fn<(p: Record<string, unknown>) => Promise<string>>();

/** Per-test rows the mocked `useReferrals` returns for the job. */
export const stub: { contacts: ReferralContact[]; pending: boolean } = {
  contacts: [],
  pending: false,
};

export async function resetOutreachMocks() {
  stub.contacts = [];
  stub.pending = false;
  mockUpsertMutate.mockReset();
  mockGenerateOutreach.mockReset().mockResolvedValue('Hi Rita, I saw the Senior Engineer role.');
  mockGenerateOutreachImprove.mockReset().mockResolvedValue('Hi Rita, warmer note.');
  // Lazy: a static import would sit inside the `@/lib/generate` mock factory's import cycle.
  (await import('@/store/session-store')).useOutreachDraftStore.getState().resetOutreachDraft();
}

export const servicesModule: Record<string, unknown> = {
  useReferrals: () => ({ data: stub.contacts }),
  useUpsertReferral: () => ({ mutate: mockUpsertMutate, isPending: stub.pending }),
  useRemoveReferral: () => ({ mutate: vi.fn(), isPending: false }),
};

export const generateModule = {
  generateOutreach: (p: Record<string, unknown>) => mockGenerateOutreach(p),
  generateOutreachImprove: (p: Record<string, unknown>) => mockGenerateOutreachImprove(p),
  CONNECTION_NOTE_LIMIT: 300,
};

export const modelSelectorModule = {
  ModelSelector: () => null,
  useCanUseAI: () => ({ canUse: true, reason: null }),
  useSelectedModel: () => 'llama3',
};

export const uiModule = (actual: typeof AjhUi) =>
  ({
    ...actual,
    ModalShell: ({ children }: { children: React.ReactNode }) => (
      <div data-testid={TEST_IDS.documents.modalShell}>{children}</div>
    ),
  }) as unknown as typeof AjhUi;

/** A stored row; override per test. */
export function row(over: Partial<ReferralContact>): ReferralContact {
  return {
    id: 'r1',
    jobUrl: 'https://acme.com/jobs/1',
    companyName: 'Acme',
    personName: 'Someone',
    recipientEmail: '',
    channel: 'email',
    status: 'draft',
    purpose: 'referral',
    createdAt: 1,
    updatedAt: 1,
    ...over,
  };
}
