import { expect, type Page, test } from '@playwright/test';

// Nearby companies end to end, against a fake backend injected through
// `window.__AJH_E2E_CLIENT__` (read by src/e2e-main.tsx). Company rows are real
// Köln entries captured from Photon, so names/addresses have real-world shape.
const COMPANIES = [
  {
    name: 'ganser.consulting GmbH',
    category: 'office=it',
    lat: 50.9387,
    lon: 6.9614,
    distanceKm: 0.18,
    address: 'Frankenwerft, 50667 Köln',
    postcode: '50667',
    city: 'Köln',
    website: 'https://www.ganser.consulting/',
    email: 'info@ganser.consulting',
    osmUrl: 'https://www.openstreetmap.org/node/7449054517',
  },
  {
    name: 'A.B.K GmbH',
    category: 'office=it',
    lat: 50.9384,
    lon: 6.9621,
    distanceKm: 0.2,
    address: 'An Groß Sankt Martin, 50667 Köln',
    osmUrl: 'https://www.openstreetmap.org/node/1',
  },
  {
    name: 'anderScore GmbH',
    category: 'office=it',
    lat: 50.9391,
    lon: 6.9619,
    distanceKm: 0.21,
    address: 'Frankenwerft 35, 50667 Köln',
    website: 'https://www.anderscore.com/',
    osmUrl: 'https://www.openstreetmap.org/node/2',
  },
];

async function boot(page: Page) {
  // Never hit the real OSM tile server from tests (fair use): serve an empty tile.
  await page.route('https://tile.openstreetmap.org/**', (r) =>
    r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.alloc(0) })
  );
  await page.addInitScript((companies) => {
    localStorage.setItem(
      'ai-job-hunter-preferences',
      JSON.stringify({
        state: { version: 3, language: 'en', onboardingCompleted: true },
        version: 3,
      })
    );
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    type Saved = { id: number; companyId: number; [k: string]: unknown };
    const store: { companies: { id: number; name: string }[]; contacts: Saved[]; next: number } = {
      companies: [],
      contacts: [],
      next: 1,
    };
    const w = window as unknown as Record<string, unknown>;
    const calls = { search: 0, open: [] as string[] };
    w.__calls = calls;
    w.__AJH_E2E_CLIENT__ = {
      geocode: {
        suggest: async () => [
          {
            display: 'Köln, Nordrhein-Westfalen, Germany',
            lat: 50.9375,
            lon: 6.9603,
            countryCode: 'DE',
          },
        ],
      },
      system: { openExternal: async (url: string) => void calls.open.push(url) },
      nearbyCompanies: {
        search: async () => {
          calls.search++;
          await sleep(800);
          const mode = w.__searchMode;
          if (mode === 'busy')
            throw 'RATE_LIMITED: OpenStreetMap service is busy, try again in a minute';
          if (mode === 'fail') throw 'NETWORK: request failed';
          if (mode === 'empty') return { companies: [], limited: false };
          return { companies, limited: true };
        },
      },
      companyContacts: {
        lookup: async (website: string) => {
          await sleep(300);
          return {
            contacts: [
              {
                kind: 'person',
                name: 'Christoph Ganser',
                role: 'Geschäftsführer',
                source: 'website',
                sourceUrl: `${website}impressum`,
              },
              {
                kind: 'inbox',
                email: 'jobs@ganser.consulting',
                source: 'website',
                sourceUrl: `${website}karriere`,
              },
            ],
            pagesVisited: [website, `${website}impressum`],
            warnings: [],
          };
        },
        save: async (company: { name: string }, contact: Record<string, unknown>) => {
          let c = store.companies.find((x) => x.name === company.name);
          if (!c) {
            c = { ...company, id: store.next++ } as { id: number; name: string };
            store.companies.push(c);
          }
          const saved = {
            name: '',
            role: '',
            email: '',
            notes: '',
            sourceUrl: '',
            createdAt: 0,
            ...contact,
            id: store.next++,
            companyId: c.id,
          };
          store.contacts.push(saved);
          return saved;
        },
        list: async () =>
          store.companies.map((company) => ({
            company: {
              website: '',
              address: '',
              lat: null,
              lon: null,
              category: '',
              osmUrl: '',
              createdAt: 0,
              ...company,
            },
            contacts: store.contacts.filter((x) => x.companyId === company.id),
          })),
        deleteContact: async (id: number) => {
          store.contacts = store.contacts.filter((x) => x.id !== id);
        },
        deleteCompany: async (id: number) => {
          store.companies = store.companies.filter((x) => x.id !== id);
          store.contacts = store.contacts.filter((x) => x.companyId !== id);
        },
        updateNotes: async () => {},
      },
    };
  }, COMPANIES);
  await page.goto('/e2e.html');
  await page.locator('a[href="/companies"]').first().click();
  await expect(page.getByTestId('companies-page')).toBeVisible();
}

async function search(page: Page) {
  await page.getByLabel('Location').click();
  await page.getByPlaceholder('Search city or postcode…').fill('Köln');
  await page.getByText('Köln, Nordrhein-Westfalen, Germany').click();
  await page.getByTestId('companies-submit').click();
}

test.describe('Nearby companies (mock backend)', () => {
  test('search → progress → results, map pins, contacts → save → saved tab → delete', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await boot(page);

    await search(page);
    await expect(page.getByTestId('companies-search-progress')).toContainText(
      'Searching OpenStreetMap'
    );
    await expect(page.getByTestId('companies-row')).toHaveCount(COMPANIES.length);
    await expect(page.getByTestId('companies-limited-notice')).toBeVisible();

    await page.getByRole('radio', { name: /map/i }).click();
    // The fixture companies sit within ~30 m, so the map clusters them: count pins plus cluster sizes.
    await expect
      .poll(async () => {
        const pins = await page.locator('.companies-map-pin').count();
        const clusters = await page.locator('.cm-cluster').allTextContents();
        return pins + clusters.reduce((n, text) => n + Number(text), 0);
      })
      .toBe(COMPANIES.length);
    await expect(page.getByText('The map could not be loaded')).toHaveCount(0);
    await page.getByRole('radio', { name: /list/i }).click();

    const row = page.getByTestId('companies-row').first();
    await row.getByRole('button', { name: /open website/i }).click();
    await expect
      .poll(() =>
        page.evaluate(() => (window as unknown as { __calls: { open: string[] } }).__calls.open)
      )
      .toContain('https://www.ganser.consulting/');

    await row.getByTestId('companies-find-contacts').click();
    await expect(page.getByTestId('companies-contact-row')).toHaveCount(2);
    await page.getByTestId('companies-save-contact').first().click();
    await expect(page.getByTestId('companies-save-contact').first()).toBeDisabled();

    await page.getByRole('tab', { name: /saved/i }).click();
    await expect(page.getByTestId('companies-saved-company')).toHaveCount(1);
    await expect(page.getByTestId('companies-saved-contact')).toContainText('Christoph Ganser');
    await page.getByTestId('companies-delete-company').click();
    const dialog = page.getByRole('dialog');
    if (await dialog.count())
      await dialog
        .getByRole('button', { name: /delete/i })
        .last()
        .click();
    await expect(page.getByTestId('companies-saved-company')).toHaveCount(0);

    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('keeps the results across a "Search jobs" round trip without searching again', async ({
    page,
  }) => {
    await boot(page);
    await search(page);
    await expect(page.getByTestId('companies-row')).toHaveCount(COMPANIES.length);

    await page.getByTestId('companies-search-jobs').first().click();
    await expect(page).toHaveURL(/\/jobs\?company=ganser/);
    await page.keyboard.press('Escape');
    await page.locator('a[href="/companies"]').first().click();

    await expect(page.getByTestId('companies-row')).toHaveCount(COMPANIES.length);
    expect(
      await page.evaluate(
        () => (window as unknown as { __calls: { search: number } }).__calls.search
      )
    ).toBe(1);
  });

  test('shows the busy error, the generic error on retry, then the empty state', async ({
    page,
  }) => {
    await boot(page);
    await page.evaluate(
      () => ((window as unknown as Record<string, unknown>).__searchMode = 'busy')
    );
    await search(page);
    await expect(page.getByTestId('companies-error')).toContainText(/busy/i);

    await page.evaluate(
      () => ((window as unknown as Record<string, unknown>).__searchMode = 'fail')
    );
    await page.getByRole('button', { name: /try again/i }).click();
    await expect(page.getByTestId('companies-error')).toContainText(/check your connection/i);

    await page.evaluate(
      () => ((window as unknown as Record<string, unknown>).__searchMode = 'empty')
    );
    await page.locator('#companies-radius').fill('3');
    await page.getByTestId('companies-submit').click();
    await expect(page.getByTestId('companies-empty')).toBeVisible();
  });
});
