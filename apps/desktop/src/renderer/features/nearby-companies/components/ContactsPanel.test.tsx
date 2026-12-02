import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

import type { LookupResult, NearbyCompany } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { NotificationProvider } from '@ajh/ui';

import { createMockClient, withProviders } from '@/test-support';

import { ContactsPanel } from './ContactsPanel';

const company = {
  name: 'Acme',
  postcode: '75001',
  city: 'Paris',
  category: 'office=it',
  lat: 1,
  lon: 2,
  osmUrl: 'https://www.openstreetmap.org/node/1',
  distanceKm: 1,
} as NearbyCompany;

function setup(result: LookupResult) {
  const lookup = vi.fn().mockResolvedValue(result);
  const client = createMockClient({ 'companyContacts.lookup': lookup });
  render(
    <NotificationProvider>
      <ContactsPanel
        id="p"
        company={company}
        website="https://acme.example/"
        countryCode="FR"
        onOpenExternal={vi.fn()}
      />
    </NotificationProvider>,
    { wrapper: withProviders(client) }
  );
  return lookup;
}

describe('ContactsPanel', () => {
  it('passes the place and shows the no-provider hint once', async () => {
    const lookup = setup({
      contacts: [
        {
          kind: 'inbox',
          email: 'info@acme.example',
          source: 'website',
          sourceUrl: 'https://acme.example/',
        },
      ],
      pagesVisited: [],
      warnings: [{ code: 'namesNoProvider' }],
    });
    await waitFor(() =>
      expect(screen.getByTestId(TEST_IDS.companies.noNamesHint)).toBeInTheDocument()
    );
    expect(lookup).toHaveBeenCalledWith('https://acme.example/', 'Acme', {
      countryCode: 'FR',
      postcode: '75001',
      city: 'Paris',
    });
    expect(
      screen.getAllByText(/Names need an AI provider|companies\.contacts\.noNames/)
    ).toHaveLength(1);
  });

  it('hides the hint when the warning is absent, even with no names', async () => {
    setup({
      contacts: [
        {
          kind: 'inbox',
          email: 'info@acme.example',
          source: 'website',
          sourceUrl: 'https://acme.example/',
        },
      ],
      pagesVisited: [],
      warnings: [],
    });
    await screen.findByTestId(TEST_IDS.companies.contactRow);
    expect(screen.queryByTestId(TEST_IDS.companies.noNamesHint)).toBeNull();
  });

  it('shows warning codes as translated text with the source and detail', async () => {
    setup({
      contacts: [],
      pagesVisited: [],
      warnings: [
        { code: 'sourceFailed', source: 'French register', detail: 'HTTP 503' },
        { code: 'timeBudget', detail: '2' },
      ],
    });
    expect(
      await screen.findByText('French register could not be reached (HTTP 503)')
    ).toBeInTheDocument();
    expect(
      screen.getByText('The website check ran out of time after 2 page(s)')
    ).toBeInTheDocument();
    expect(screen.queryByText(/sourceFailed/)).toBeNull();
  });

  it('renders a registry person without email: no Copy, Save enabled, no bare "verified"', async () => {
    setup({
      contacts: [
        {
          kind: 'person',
          name: 'Jane Roe',
          role: 'Director',
          source: 'registry',
          sourceUrl: 'https://register.example/1',
        },
      ],
      pagesVisited: [],
      warnings: [],
    });
    await screen.findByText('Jane Roe');
    expect(screen.queryByTestId(TEST_IDS.companies.copyEmail)).toBeNull();
    expect(screen.getByTestId(TEST_IDS.companies.saveContact)).toBeEnabled();
    expect(screen.getByText(/From company register/)).toBeInTheDocument();
  });

  it('maps Hunter verification: valid and accept_all labelled, unknown silent', async () => {
    setup({
      contacts: [
        {
          kind: 'person',
          name: 'A',
          email: 'a@acme.example',
          source: 'hunter',
          sourceUrl: 'https://h.example',
          verification: 'valid',
        },
        {
          kind: 'person',
          name: 'B',
          email: 'b@acme.example',
          source: 'hunter',
          sourceUrl: 'https://h.example',
          verification: 'accept_all',
        },
        {
          kind: 'person',
          name: 'C',
          email: 'c@acme.example',
          source: 'hunter',
          sourceUrl: 'https://h.example',
          verification: 'unknown',
        },
      ],
      pagesVisited: [],
      warnings: [],
    });
    await screen.findByText('A');
    expect(screen.getAllByText(/Checked by Hunter/)).toHaveLength(1);
    expect(screen.getAllByText(/Catch-all domain: unverified/)).toHaveLength(1);
  });
});
