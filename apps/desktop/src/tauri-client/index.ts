/**
 * TauriInvokeClient — implements AppClient using Tauri v2 invoke + listen.
 *
 * Used by apps/desktop/src/main.tsx instead of the Electron window.api bridge.
 * The shape is structurally identical to the Electron client so all service
 * hooks work without modification.
 *
 * Event subscriptions: Tauri's listen() is async. We return a sync cleanup
 * function that cancels the listener once the promise resolves. This matches
 * the Electron preload pattern.
 *
 * Unimplemented commands return stubs (null / []) so the UI degrades
 * gracefully while parity is being built up incrementally.
 */
import type { AppClient } from '@/lib/app-client';

import { achievementFacts } from './namespaces/achievementFacts/index.js';
import { ai } from './namespaces/ai/index.js';
import { aiGenerations } from './namespaces/aiGenerations/index.js';
import { applications } from './namespaces/applications/index.js';
import { autopilot } from './namespaces/autopilot/index.js';
import { boards } from './namespaces/boards/index.js';
import { cliAgents } from './namespaces/cliAgents/index.js';
import { companyContacts } from './namespaces/companyContacts/index.js';
import { companyOverview } from './namespaces/companyOverview/index.js';
import { companyResearch } from './namespaces/companyResearch/index.js';
import { contactProfile } from './namespaces/contactProfile/index.js';
import { credentials } from './namespaces/credentials/index.js';
import { data } from './namespaces/data/index.js';
import { dedup } from './namespaces/dedup/index.js';
import { dialog } from './namespaces/dialog/index.js';
import { discovery } from './namespaces/discovery/index.js';
import { documents } from './namespaces/documents/index.js';
import { emailWatch } from './namespaces/emailWatch/index.js';
import { exportNs } from './namespaces/export/index.js';
import { extensionBridge } from './namespaces/extensionBridge/index.js';
import { geocode } from './namespaces/geocode/index.js';
import { github } from './namespaces/github/index.js';
import { help } from './namespaces/help/index.js';
import { insights } from './namespaces/insights/index.js';
import { jobPreferences } from './namespaces/jobPreferences/index.js';
import { jobs } from './namespaces/jobs/index.js';
import { linkedin } from './namespaces/linkedin/index.js';
import { match } from './namespaces/match/index.js';
import { menu } from './namespaces/menu/index.js';
import { nearbyCompanies } from './namespaces/nearbyCompanies/index.js';
import { notifications } from './namespaces/notifications/index.js';
import { portablePrefs } from './namespaces/portablePrefs/index.js';
import { privacy } from './namespaces/privacy/index.js';
import { referrals } from './namespaces/referrals/index.js';
import { resume } from './namespaces/resume/index.js';
import { resumePipeline } from './namespaces/resumePipeline/index.js';
import { scrape } from './namespaces/scrape/index.js';
import { support } from './namespaces/support/index.js';
import { sync } from './namespaces/sync/index.js';
import { system } from './namespaces/system/index.js';
import { updater } from './namespaces/updater/index.js';

export function createTauriInvokeClient(): AppClient {
  return {
    aiGenerations: aiGenerations as AppClient['aiGenerations'],
    applications: applications as AppClient['applications'],
    system: system as AppClient['system'],
    jobs: jobs as AppClient['jobs'],
    ai: ai as AppClient['ai'],
    // list() returns RawDoc[] on the wire; callers use normalise(). A deferred
    // PR will align the serde fields so the cast can be tightened to a plain `as`.
    documents: documents as unknown as AppClient['documents'],
    jobPreferences: jobPreferences as AppClient['jobPreferences'],
    contactProfile: contactProfile as AppClient['contactProfile'],
    portablePrefs: portablePrefs as AppClient['portablePrefs'],
    github: github as AppClient['github'],
    extensionBridge: extensionBridge as AppClient['extensionBridge'],
    emailWatch: emailWatch as AppClient['emailWatch'],
    sync: sync as AppClient['sync'],
    insights,
    export: exportNs as AppClient['export'],
    scrape: scrape as AppClient['scrape'],
    match: match as AppClient['match'],
    geocode: geocode as AppClient['geocode'],
    credentials: credentials as AppClient['credentials'],
    linkedin: linkedin as AppClient['linkedin'],
    boards: boards as AppClient['boards'],
    cliAgents: cliAgents as AppClient['cliAgents'],
    privacy: privacy as AppClient['privacy'],
    achievementFacts: achievementFacts as AppClient['achievementFacts'],
    referrals: referrals as AppClient['referrals'],
    updater: updater as AppClient['updater'],
    resume: resume as AppClient['resume'],
    resumePipeline: resumePipeline as AppClient['resumePipeline'],
    support: support as AppClient['support'],
    help: help as AppClient['help'],
    autopilot: autopilot as AppClient['autopilot'],
    menu: menu as AppClient['menu'],
    notifications: notifications as AppClient['notifications'],
    dialog: dialog as AppClient['dialog'],
    data: data as AppClient['data'],
    dedup: dedup as AppClient['dedup'],
    discovery: discovery as AppClient['discovery'],
    nearbyCompanies,
    companyContacts,
    companyResearch,
    companyOverview,
  } satisfies AppClient;
}
