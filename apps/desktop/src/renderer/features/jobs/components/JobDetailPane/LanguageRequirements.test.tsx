import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@ajh/translations', () => ({
  useTranslation: () => ({
    i18n: { resolvedLanguage: 'en' },
    t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${Object.values(p).join(',')}` : k),
  }),
}));

import { LanguageRequirements } from './LanguageRequirements';

describe('LanguageRequirements', () => {
  it('shows each language, level, requirement and the AI source', () => {
    render(
      <LanguageRequirements
        languages={{
          source: 'ai',
          items: [
            { language: 'de', level: 'C1', requirement: 'required' },
            { language: 'fr', requirement: 'nice_to_have' },
          ],
        }}
      />
    );
    expect(screen.getByText('German')).toBeTruthy();
    expect(screen.getByText('jobs.languageReq.level:C1')).toBeTruthy();
    expect(screen.getByText('jobs.languageReq.required')).toBeTruthy();
    expect(screen.getByText('French')).toBeTruthy();
    expect(screen.getByText('jobs.languageReq.niceToHave')).toBeTruthy();
    expect(screen.getByText('jobs.languageReq.sourceAi')).toBeTruthy();
  });

  it('labels the detector source', () => {
    render(
      <LanguageRequirements
        languages={{ source: 'detector', items: [{ language: 'nl', requirement: 'required' }] }}
      />
    );
    expect(screen.getByText('jobs.languageReq.sourceDetector')).toBeTruthy();
  });

  it.each([undefined, { source: 'detector' as const, items: [] }])(
    'renders nothing for %j',
    (l) => {
      const { container } = render(<LanguageRequirements languages={l} />);
      expect(container.innerHTML).toBe('');
    }
  );
});
