import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { clearOnboardingMirror, markOnboardingComplete } from '@/lib/onboarding-mirror';

import {
  type AiProvider,
  ApplicantPreferencesSchema,
  DOCUMENT_BODY_PT_MAX,
  DOCUMENT_BODY_PT_MIN,
  type LocalModelLimits,
  type PerformanceProfile,
  type PerProviderSettings,
  type Preferences,
  type PromptQuality,
  resolveProfile,
} from '../preferences-schema';

// Migration function to handle version updates
const STORE_VERSION = 5;

// Cap on the persisted "Recent locations" list (most-recent first).
const MAX_RECENT_LOCATIONS = 5;

/**
 * Drops a persisted value the schema would refuse (a hand-edited or stale
 * `pageTarget`, an over-cap `softSkills`) so it never reaches the backend —
 * only that field goes; every other preference survives.
 */
export const sanitizePersisted = (state: Record<string, unknown>): Record<string, unknown> => {
  const next = { ...state };
  if (next.pageTarget !== undefined && next.pageTarget !== 1 && next.pageTarget !== 2) {
    delete next.pageTarget;
  }
  // Each applicant field is validated on its own, so one bad value (a number where
  // text belongs) is dropped without costing the user the valid siblings.
  if (next.applicant && typeof next.applicant === 'object') {
    const shape = ApplicantPreferencesSchema.shape;
    const applicant: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(next.applicant)) {
      const field = (shape as Record<string, { safeParse: (v: unknown) => { success: boolean } }>)[
        key
      ];
      if (field?.safeParse(value).success) applicant[key] = value;
    }
    next.applicant = applicant;
  } else {
    delete next.applicant;
  }
  return next;
};

const migratePreferences = (state: Record<string, unknown>, version: number): Preferences => {
  // v0 → v1: baseline
  if (version < 1) {
    state = { ...state, version: 1, lastUpdated: new Date().toISOString() };
  }

  // v1 → v2: flatten { provider, model, baseUrl } → { activeProvider, providers: { … } }
  if (version < 2) {
    const old = state.aiProviderConfig as
      { provider?: string; model?: string; baseUrl?: string } | undefined;
    if (old && 'provider' in old) {
      const p = old.provider ?? 'ollama';
      state = {
        ...state,
        aiProviderConfig: {
          activeProvider: p,
          providers: { [p]: { model: old.model ?? '', baseUrl: old.baseUrl } },
        },
        version: 2,
        lastUpdated: new Date().toISOString(),
      };
    }
  }

  // v2 → v3: add promptQuality default
  if (version < 3) {
    state = { ...state, promptQuality: 'auto', version: 3, lastUpdated: new Date().toISOString() };
  }

  // v3 → v4: add fetchCompanyLogos (DEFAULT OFF — third-party egress, privacy opt-in)
  if (version < 4) {
    state = {
      ...state,
      fetchCompanyLogos: false,
      version: 4,
      lastUpdated: new Date().toISOString(),
    };
  }

  // v4 → v5: add generationDepth (DEFAULT `fast` — the depth every existing
  // install has been running; upgrading must never silently multiply spend).
  if (version < 5) {
    state = {
      ...state,
      generationDepth: 'fast',
      version: 5,
      lastUpdated: new Date().toISOString(),
    };
  }

  return state as Preferences;
};

// Default preferences
export const defaultPreferences: Preferences = {
  userName: '',
  version: 1,
  language: 'en',
  outputTone: 'professional',
  outputLanguage: 'auto',
  performanceMode: 'balanced',
  promptQuality: 'auto',
  debugMode: false,
  semanticScoring: false,
  autoIndexOnUpload: false,
  closeToTray: true,
  recentLocations: [],
  onboardingCompleted: false,
  contactPromptSeen: false,
  sidebarCollapsed: false,
  fetchCompanyLogos: false,
  lastUpdated: new Date().toISOString(),
};

// Create the preferences store
interface PreferencesActions {
  setUserName: (userName: string) => void;
  setLanguage: (language: string) => void;
  // Routing (activeProvider / per-provider model+baseUrl) is now backend-owned
  // (task #16); the renderer switches/edits it via the `ai_set_*` service hooks.
  // Only the renderer-side TUNING knobs survive here: `setProviderSettings` still
  // writes `effort` (reasoning effort — any provider whose CURRENT model
  // supports it, not just a CLI agent; see `PerProviderSettingsSchema`'s doc
  // comment) and `setLocalModelLimits` writes `modelLimits` (num_ctx /
  // temperature) onto `aiProviderConfig`.
  setProviderSettings: (provider: AiProvider, settings: Partial<PerProviderSettings>) => void;
  setLocalModelLimits: (model: string, limits: Partial<LocalModelLimits>) => void;
  setOutputTone: (outputTone: Preferences['outputTone']) => void;
  setOutputLanguage: (outputLanguage: string) => void;
  setResume: (resume: Preferences['resume']) => void;
  setApplicant: (applicant: Preferences['applicant']) => void;
  setPerformanceMode: (performanceMode: Preferences['performanceMode']) => void;
  /**
   * Replace the custom performance profile (full-object set). The custom UI
   * computes the merged profile before calling, so this is a straight assignment.
   */
  setCustomPerformance: (profile: PerformanceProfile) => void;
  setPromptQuality: (promptQuality: PromptQuality) => void;
  setDebugMode: (enabled: boolean) => void;
  setSemanticScoring: (enabled: boolean) => void;
  setAutoIndexOnUpload: (enabled: boolean) => void;
  setCloseToTray: (enabled: boolean) => void;
  /** Record a picked job-search location (dedup + most-recent-first, capped). */
  addRecentLocation: (location: string) => void;
  setOnboardingComplete: () => void;
  /** Re-arm the onboarding wizard so it replays on next launch. */
  resetOnboarding: () => void;
  setContactPromptSeen: () => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setFetchCompanyLogos: (enabled: boolean) => void;
  /** Remembered export font family; `undefined` = template default. */
  setDocumentFontFamily: (family: Preferences['documentFontFamily']) => void;
  /** Remembered export body size in pt (clamped to the allowed range); `undefined` = template default. */
  setDocumentBodyPt: (pt: number | undefined) => void;
  /** Remembered résumé page target; `undefined` = market default. */
  setPageTarget: (target: Preferences['pageTarget']) => void;
  resetPreferences: () => void;
}

type PreferencesStore = Preferences & PreferencesActions;

export const usePreferencesStore = create<PreferencesStore>()(
  persist(
    (set) => {
      // Every simple setter stamps `lastUpdated` the same way.
      const patch = (change: Partial<Preferences>) =>
        set((state) => ({ ...state, ...change, lastUpdated: new Date().toISOString() }));
      return {
        ...defaultPreferences,
        setUserName: (userName: string) => patch({ userName }),

        setLanguage: (language: string) => patch({ language }),

        setProviderSettings: (provider: AiProvider, settings: Partial<PerProviderSettings>) =>
          set((state) => {
            const existing = state.aiProviderConfig?.providers?.[provider] ?? { model: '' };
            return {
              ...state,
              aiProviderConfig: {
                activeProvider: state.aiProviderConfig?.activeProvider ?? 'ollama',
                providers: {
                  ...state.aiProviderConfig?.providers,
                  [provider]: { ...existing, ...settings },
                },
              },
              lastUpdated: new Date().toISOString(),
            };
          }),

        // Per-model limits live under the local (ollama) provider, keyed by model
        // name, and are deep-merged so context-window and max-output update
        // independently.
        setLocalModelLimits: (model: string, limits: Partial<LocalModelLimits>) =>
          set((state) => {
            const ollama = state.aiProviderConfig?.providers?.ollama ?? { model: '' };
            const existingLimits = ollama.modelLimits ?? {};
            return {
              ...state,
              aiProviderConfig: {
                activeProvider: state.aiProviderConfig?.activeProvider ?? 'ollama',
                providers: {
                  ...state.aiProviderConfig?.providers,
                  ollama: {
                    ...ollama,
                    modelLimits: {
                      ...existingLimits,
                      [model]: { ...existingLimits[model], ...limits },
                    },
                  },
                },
              },
              lastUpdated: new Date().toISOString(),
            };
          }),

        setOutputTone: (outputTone: Preferences['outputTone']) => patch({ outputTone }),

        setOutputLanguage: (outputLanguage: string) => patch({ outputLanguage }),

        setResume: (resume: Preferences['resume']) => patch({ resume }),

        setApplicant: (applicant: Preferences['applicant']) => patch({ applicant }),

        setPerformanceMode: (performanceMode: Preferences['performanceMode']) =>
          patch({ performanceMode }),

        setCustomPerformance: (customPerformance: PerformanceProfile) =>
          patch({ customPerformance }),

        setPromptQuality: (promptQuality: PromptQuality) => patch({ promptQuality }),

        setDebugMode: (debugMode: boolean) => patch({ debugMode }),

        setSemanticScoring: (semanticScoring: boolean) => patch({ semanticScoring }),

        setAutoIndexOnUpload: (autoIndexOnUpload: boolean) => patch({ autoIndexOnUpload }),

        setCloseToTray: (closeToTray: boolean) => patch({ closeToTray }),

        addRecentLocation: (location: string) =>
          set((state) => {
            const trimmed = location.trim();
            if (!trimmed) return state;
            const existing = state.recentLocations ?? [];
            // Most-recent first, de-duplicated, capped.
            const next = [trimmed, ...existing.filter((l) => l !== trimmed)].slice(
              0,
              MAX_RECENT_LOCATIONS
            );
            return { ...state, recentLocations: next, lastUpdated: new Date().toISOString() };
          }),

        setOnboardingComplete: () => {
          void markOnboardingComplete();
          patch({ onboardingCompleted: true });
        },

        resetOnboarding: () => {
          void clearOnboardingMirror();
          patch({ onboardingCompleted: false });
        },

        setContactPromptSeen: () => patch({ contactPromptSeen: true }),

        toggleSidebar: () =>
          set((state) => ({
            ...state,
            sidebarCollapsed: !state.sidebarCollapsed,
            lastUpdated: new Date().toISOString(),
          })),

        setSidebarCollapsed: (sidebarCollapsed: boolean) => patch({ sidebarCollapsed }),

        setFetchCompanyLogos: (fetchCompanyLogos: boolean) => patch({ fetchCompanyLogos }),

        setDocumentFontFamily: (documentFontFamily) => patch({ documentFontFamily }),

        setDocumentBodyPt: (pt) =>
          patch({
            documentBodyPt:
              pt === undefined || !Number.isFinite(pt)
                ? undefined
                : Math.min(DOCUMENT_BODY_PT_MAX, Math.max(DOCUMENT_BODY_PT_MIN, pt)),
          }),

        setPageTarget: (pageTarget) => patch({ pageTarget }),

        resetPreferences: () =>
          patch({
            ...defaultPreferences,
            customPerformance: undefined,
            documentFontFamily: undefined,
            documentBodyPt: undefined,
            pageTarget: undefined,
          }),
      };
    },
    {
      name: 'ai-job-hunter-preferences',
      storage: createJSONStorage(() => localStorage),
      version: STORE_VERSION,
      merge: (persisted, current) => ({
        ...current,
        ...sanitizePersisted((persisted ?? {}) as Record<string, unknown>),
      }),
      migrate: (persistedState: unknown, version: number) => {
        return migratePreferences(persistedState as Record<string, unknown>, version);
      },
    }
  )
);

// Selectors for common use cases
export const useDocumentFontFamily = () => usePreferencesStore((s) => s.documentFontFamily);
export const useDocumentBodyPt = () => usePreferencesStore((s) => s.documentBodyPt);
export const useUserName = () => usePreferencesStore((state) => state.userName);
export const useAiProviderConfig = () => usePreferencesStore((state) => state.aiProviderConfig);
export const useOutputTone = () => usePreferencesStore((state) => state.outputTone);
export const useOutputLanguage = () =>
  usePreferencesStore((state) => state.outputLanguage ?? 'auto');
export const useOnboardingCompleted = () =>
  usePreferencesStore((state) => state.onboardingCompleted);
export const useContactPromptSeen = () =>
  usePreferencesStore((state) => state.contactPromptSeen ?? false);
export const useApplicant = () => usePreferencesStore((state) => state.applicant);
export const usePerformanceMode = () => usePreferencesStore((state) => state.performanceMode);
// Resolved profile (preset or custom). Equals `customPerformance` in custom mode.
export const useResolvedPerformanceProfile = (): PerformanceProfile =>
  usePreferencesStore((state) =>
    resolveProfile({
      performanceMode: state.performanceMode,
      customPerformance: state.customPerformance,
    })
  );
export const usePromptQuality = () => usePreferencesStore((state) => state.promptQuality ?? 'auto');
export const useDebugMode = () => usePreferencesStore((state) => state.debugMode ?? false);
export const useSemanticScoring = () =>
  usePreferencesStore((state) => state.semanticScoring ?? false);
export const useAutoIndexOnUpload = () =>
  usePreferencesStore((state) => state.autoIndexOnUpload ?? false);
export const useCloseToTray = () => usePreferencesStore((state) => state.closeToTray ?? true);
export const useRecentLocations = () => usePreferencesStore((state) => state.recentLocations ?? []);
export const useSidebarCollapsed = () =>
  usePreferencesStore((state) => state.sidebarCollapsed ?? false);
export const useToggleSidebar = () => usePreferencesStore((state) => state.toggleSidebar);
export const useFetchCompanyLogos = () =>
  usePreferencesStore((state) => state.fetchCompanyLogos ?? false);
