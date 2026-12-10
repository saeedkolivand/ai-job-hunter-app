import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('@ajh/translations', () => ({
  useTranslation: () => ({
    i18n: { resolvedLanguage: 'en' },
    t: (k: string, p?: Record<string, unknown>) =>
      k === 'jobs.languageFold.requires' ? `Requires ${String(p?.languages)}` : k,
  }),
}));

import { RequiredLanguageFold } from './index';

const full = <div>FULL ROW</div>;

describe('RequiredLanguageFold', () => {
  it('folds a flagged job to title, company and the reason, then expands in place', async () => {
    const user = userEvent.setup();
    render(
      <RequiredLanguageFold title="Dev" company="Acme" requiresLanguages={['de', 'nl']}>
        {full}
      </RequiredLanguageFold>
    );
    expect(screen.getByText('Dev')).toBeTruthy();
    expect(screen.getByText('Acme')).toBeTruthy();
    expect(screen.getByText(/Requires German and Dutch/)).toBeTruthy();
    expect(screen.queryByText('FULL ROW')).toBeNull();

    const toggle = screen.getByRole('button');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    toggle.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByText('FULL ROW')).toBeTruthy();
    expect(screen.queryByText(/Requires German/)).toBeNull();
  });

  it('names a single language', () => {
    render(
      <RequiredLanguageFold title="Dev" company="Acme" requiresLanguages={['de']}>
        {full}
      </RequiredLanguageFold>
    );
    expect(screen.getByText(/Requires German$/)).toBeTruthy();
  });

  it.each([undefined, []])('leaves an unflagged job unchanged (%j)', (flag) => {
    render(
      <RequiredLanguageFold title="Dev" company="Acme" requiresLanguages={flag}>
        {full}
      </RequiredLanguageFold>
    );
    expect(screen.getByText('FULL ROW')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it.each(['{Enter}', ' '])(
    'expands on %j even inside a listbox that cancels Enter/Space',
    async (key) => {
      const user = userEvent.setup();
      render(
        <div
          role="listbox"
          tabIndex={0}
          aria-label="list"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') e.preventDefault();
          }}
        >
          <RequiredLanguageFold title="Dev" company="Acme" requiresLanguages={['de']}>
            {full}
          </RequiredLanguageFold>
        </div>
      );
      screen.getByRole('button').focus();
      await user.keyboard(key);
      expect(screen.getByText('FULL ROW')).toBeTruthy();
    }
  );
});
