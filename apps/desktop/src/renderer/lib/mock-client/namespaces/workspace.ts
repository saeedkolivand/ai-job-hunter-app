import type { AppClient } from '../../app-client';
import { emptyList, noop, unsub } from './helpers';

export const workspaceNamespaces = (): Pick<
  AppClient,
  | 'applications'
  | 'documents'
  | 'jobPreferences'
  | 'dedup'
  | 'discovery'
  | 'nearbyCompanies'
  | 'companyContacts'
  | 'companyResearch'
  | 'companyOverview'
  | 'contactProfile'
  | 'portablePrefs'
  | 'github'
> => ({
  applications: {
    list: emptyList,
    get: async () => ({ application: null, events: [] }),
    setStatus: async () => ({ success: true }),
    acceptStatusEvent: async () => ({ success: true }),
    rejectStatusEvent: async () => ({ success: true }),
    update: async () => ({ success: true }),
    remove: async () => ({ success: true }),
    track: async () => ({ success: true }),
    saveFromPosting: async () => ({ success: true }),
    onChanged: unsub,
  },

  documents: {
    list: emptyList,
    getText: async () => '',
    import: noop,
    recommendTemplate: async () => ({
      templateId: 'classic',
      locale: 'en',
      atsSuggested: false,
      rationale: 'Mock recommendation.',
    }),
    remove: noop,
    setDefault: noop,
    setBase: noop,
    setTitle: noop,
    exportDocument: async () => ({ data: [], mimeType: 'text/plain', filename: 'mock.txt' }),
    exportAndSave: noop,
    renderPreviewImages: async () => ({ pages: [], mimeType: 'image/svg+xml' }),
  },

  jobPreferences: {
    get: async () => ({}),
    set: noop,
    setSalaryExpectation: noop,
    setExtraAgencyCompanies: noop,
    setSemanticScoring: noop,
  },

  dedup: {
    markNotDuplicate: async () => ({ success: true }),
  },

  discovery: {
    searchCompanies: emptyList,
    setStarred: async () => ({ success: true }),
    watched: emptyList,
  },

  nearbyCompanies: {
    search: async () => ({ companies: [], limited: false }),
  },

  companyContacts: {
    lookup: async () => ({ contacts: [], pagesVisited: [], warnings: [] }),
    createCompany: async () => 1,
    save: async (_company, contact) => ({
      id: 1,
      companyId: 1,
      name: contact.name ?? '',
      role: contact.role ?? '',
      email: contact.email ?? '',
      source: contact.source,
      sourceUrl: contact.sourceUrl ?? '',
      notes: contact.notes ?? '',
      createdAt: 0,
    }),
    list: emptyList,
    deleteContact: noop,
    deleteCompany: noop,
    updateNotes: noop,
  },

  companyOverview: {
    get: async (name) => ({
      key: name.toLowerCase(),
      displayName: name,
      applications: [],
      postings: [],
      outreach: [],
      watched: [],
    }),
    suggestWebsite: async () => ({ suggestions: [], warnings: [] }),
  },

  companyResearch: {
    run: async () => ({
      fetchedAt: 0,
      website: '',
      pagesVisited: [],
      brief: null,
      fit: null,
      openRoles: null,
      facts: null,
      news: [],
      github: null,
      warnings: [],
    }),
    get: async () => null,
    translateBrief: async () => {
      throw new Error('No cached brief');
    },
  },

  contactProfile: {
    get: async () => ({}),
    set: async () => ({ success: true }),
    headerLine: async () => '',
  },

  portablePrefs: {
    get: async () => ({ values: {}, migrated: true }),
    set: async () => ({ success: true }),
    migrate: async () => ({ values: {}, migrated: true }),
  },

  github: {
    importRepos: emptyList,
  },
});
