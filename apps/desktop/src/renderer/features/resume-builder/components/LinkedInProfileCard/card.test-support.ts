/**
 * Shared mocks for the LinkedInProfileCard tests. The real `useLinkedInProfile`
 * hook + session store run; only the model call, the service hooks and the
 * router are replaced. Never import the component under test from here.
 */
import { vi } from 'vitest';

export const mockGenerate = vi.fn<(p: Record<string, unknown>) => Promise<string>>();
export const mockImport = vi.fn<(url: string) => Promise<unknown>>();
export const mockNavigate: ReturnType<typeof vi.fn> = vi.fn();

export const stub: { resumeId: string | null } = { resumeId: 'doc1' };

export const RESUME = 'Jane Doe\nStaff Engineer at Acme. Led the billing migration.';
export const MODEL_OUTPUT =
  'HEADLINE:\nStaff Engineer | Billing\n\nABOUT:\nI build billing systems.\n\nROLE: Staff Engineer, Acme\n- Led the billing migration';

export async function resetCardMocks() {
  stub.resumeId = 'doc1';
  mockGenerate.mockReset().mockResolvedValue(MODEL_OUTPUT);
  mockImport.mockReset();
  mockNavigate.mockReset();
  // Lazy: a static import would sit inside the `@/lib/generate` mock factory's import cycle.
  (await import('@/store/session-store')).useLinkedInProfileStore.getState().resetLinkedInProfile();
}

export const generateModule = {
  generateLinkedInProfile: (p: Record<string, unknown>) => mockGenerate(p),
};

export const servicesModule = () => ({
  useDocumentText: () => ({ data: stub.resumeId ? RESUME : '' }),
  useProfileImport: () => ({ mutateAsync: mockImport, isPending: false }),
});

export const defaultResumeModule = () => ({
  useDefaultResume: () => (stub.resumeId ? { id: stub.resumeId, name: 'cv.pdf' } : null),
});

export const modelSelectorModule = {
  ModelSelector: () => null,
  useCanUseAI: () => ({ canUse: true, reason: null }),
  useSelectedModel: () => 'llama3',
};
