/**
 * AutopilotCard header — the target line shows the first title/place plus "+N",
 * with the full lists in the tooltip. Shared mocks live in ./test-render.
 */

import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';

import { makeAutopilot, renderCard } from './test-render';

function withTarget(queries: string[], locations: { location: string }[]) {
  const ap = makeAutopilot();
  return { ...ap, target: { ...ap.target, queries, locations } };
}

describe('AutopilotCard header — multi-search target line', () => {
  it('shows a single title plainly, with no "+N"', () => {
    renderCard(withTarget(['Frontend Engineer'], []));
    expect(screen.getByText(/"Frontend Engineer"/)).toHaveTextContent(/^"Frontend Engineer"$/);
  });

  it('shows the first title and place with +N and the full lists as tooltips', () => {
    renderCard(
      withTarget(
        ['Frontend Engineer', 'React Developer', 'UI Engineer'],
        [{ location: 'Berlin' }, { location: 'Paris' }]
      )
    );
    const titles = screen.getByText(/"Frontend Engineer"/);
    expect(titles).toHaveTextContent('"Frontend Engineer" +2');
    expect(titles).toHaveAttribute('title', 'Frontend Engineer, React Developer, UI Engineer');
    const places = screen.getByText(/Berlin/);
    expect(places).toHaveTextContent('· Berlin +1');
    expect(places).toHaveAttribute('title', 'Berlin, Paris');
  });
});

describe('AutopilotCard header — legacy country-only target', () => {
  it('shows the country name instead of an empty place', () => {
    renderCard(withTarget(['Dev'], [{ location: '', countryCode: 'de' } as { location: string }]));
    expect(screen.getByText(/Germany/)).toHaveAttribute('title', 'Germany');
  });
});
