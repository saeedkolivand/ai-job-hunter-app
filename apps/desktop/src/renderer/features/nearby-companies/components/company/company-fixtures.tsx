import { vi } from 'vitest';
import { render } from '@testing-library/react';

import type {
  CompanyOverview,
  CompanyResearch,
  ResearchBrief,
  ResearchGithubOrg,
  ResearchOpenRoles,
} from '@ajh/shared';
import { NotificationProvider } from '@ajh/ui';

import type { AppClient } from '@/lib/app-client';
import { createMockClient, makeQueryClient, withProviders } from '@/test-support';

import { SAVED } from '../test-harness';
import { CompanyPage } from './CompanyPage';

export const BRIEF: ResearchBrief = {
  summary: 'Zeta builds payment software.',
  products: ['Pay'],
  customers: ['Banks'],
  techStack: ['Rust'],
  values: [],
  locations: ['Berlin'],
  hooks: [{ text: 'Congrats on the Pay launch', sourceUrl: 'https://zeta.example/blog' }],
};

export const OPEN_ROLES: ResearchOpenRoles = {
  ats: 'greenhouse',
  slug: 'zeta',
  boardUrl: 'https://boards.greenhouse.io/zeta',
  total: 1,
  roles: [
    { title: 'Backend Engineer', location: 'Berlin', url: 'https://boards.greenhouse.io/zeta/1' },
  ],
};

export const GITHUB: ResearchGithubOrg = {
  login: 'zeta',
  url: 'https://github.com/zeta',
  description: 'Open source',
  publicRepos: 12,
  languages: ['Rust'],
  repos: [
    {
      name: 'pay-core',
      url: 'https://github.com/zeta/pay-core',
      description: '',
      language: 'Rust',
      pushed: '2026-11-20',
    },
  ],
};

export const EMPTY: CompanyResearch = {
  fetchedAt: Date.UTC(2026, 11, 3),
  website: 'https://zeta.example/',
  pagesVisited: [],
  brief: null,
  fit: null,
  openRoles: null,
  facts: null,
  news: [],
  github: null,
  warnings: [],
};

export const FULL: CompanyResearch = {
  ...EMPTY,
  brief: BRIEF,
  fit: {
    overlaps: ['Rust experience'],
    gaps: ['No PCI work'],
    angle: 'Lead with Rust.',
    resumeId: 'r1',
  },
  openRoles: OPEN_ROLES,
  facts: {
    wikidataUrl: 'https://www.wikidata.org/wiki/Q1',
    foundedYear: 2012,
    employees: 250,
    industries: ['Fintech'],
    parent: null,
  },
  news: [
    {
      title: 'Zeta raises',
      url: 'https://news.example/a',
      date: '2026-11-01',
      domain: 'news.example',
    },
  ],
  github: GITHUB,
};

export const OVERVIEW: CompanyOverview = {
  key: 'zeta',
  displayName: 'Zeta Systems',
  savedCompanyId: 7,
  website: 'https://zeta.example/',
  applications: [{ id: 'a1', title: 'Backend Engineer', status: 'applied', date: 1, jobUrl: '' }],
  postings: [
    {
      id: 'p1',
      url: 'https://jobs.example/p1',
      title: 'Platform Engineer',
      location: 'Berlin',
      board: 'greenhouse',
    },
  ],
  outreach: [
    {
      id: 'o1',
      name: 'Ada',
      recipientEmail: '',
      role: 'EM',
      status: 'sent',
      jobUrl: '',
      purpose: '',
    },
  ],
  watched: [{ atsKind: 'greenhouse', slug: 'zeta', starred: false }],
};

export const NO_OVERVIEW: CompanyOverview = {
  ...OVERVIEW,
  applications: [],
  postings: [],
  outreach: [],
  watched: [],
};

export function renderCompany(
  overrides: Record<string, (...args: never[]) => unknown>,
  saved = SAVED,
  id = 7,
  reuse?: { client: AppClient; queryClient: ReturnType<typeof makeQueryClient> }
): { client: AppClient; queryClient: ReturnType<typeof makeQueryClient>; unmount: () => void } {
  const queryClient = reuse?.queryClient ?? makeQueryClient();
  const client =
    reuse?.client ??
    createMockClient({
      'companyContacts.list': vi.fn().mockResolvedValue(saved),
      'companyResearch.get': vi.fn().mockResolvedValue(null),
      'discovery.watched': vi.fn().mockResolvedValue([]),
      'companyOverview.get': vi.fn().mockResolvedValue(NO_OVERVIEW),
      ...overrides,
    });
  const utils = render(
    <NotificationProvider>
      <CompanyPage companyId={id} />
    </NotificationProvider>,
    { wrapper: withProviders(client, queryClient) }
  );
  return { client, queryClient, unmount: utils.unmount };
}
