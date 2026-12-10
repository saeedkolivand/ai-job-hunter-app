import type { BoardConnectResult, BoardStatus, CookieImportResult } from './boards';

export interface LinkedinContract {
  // `connect`/`disconnect`/`getStatus`/`importCookies` dispatch the SAME Tauri command as their
  // `BoardsContract` namesake (`boardId: 'linkedin'` baked in). The two contracts' TSDoc wording
  // for those members is free to differ (issue #1183 F2) — the agent-CLI catalogue generator's
  // duplicate-call-site guard (`gen-agent-catalogue.ts`'s `mergeCatalogueEntry`) only enforces
  // that two namespaces sharing a dispatched command agree on its ARGUMENT shape (the contract
  // `check_input` actually validates); the published DESCRIPTION is keyed per namespace, so this
  // file keeps its own LinkedIn-specific wording without failing codegen.

  /** Connect to LinkedIn by opening a plain browser window for manual sign-in (Google sign-in works). */
  connect(): Promise<BoardConnectResult>;

  /** "I'm done signing in": closes the open LinkedIn sign-in window and checks the session. */
  finishLogin(): Promise<{ success: boolean }>;

  /** Disconnect and clear LinkedIn session. */
  disconnect(): Promise<void>;

  /** Get current LinkedIn session status, including whether the sign-in window is open. */
  getStatus(): Promise<BoardStatus>;

  /** Fetch a LinkedIn profile URL and return extracted resume text. */
  importProfileFromUrl(
    url: string
  ): Promise<{ text: string; name?: string; platform: string } | { error: string }>;

  /** Import an existing LinkedIn session from the installed browser's cookie store. */
  importCookies(): Promise<CookieImportResult>;
}

export const LINKEDIN_CHANNELS = {
  connect: 'linkedin:connect',
  finishLogin: 'linkedin:finishLogin',
  disconnect: 'linkedin:disconnect',
  getStatus: 'linkedin:getStatus',
  importProfileFromUrl: 'linkedin:importProfileFromUrl',
  importCookies: 'linkedin:importCookies',
} as const;
