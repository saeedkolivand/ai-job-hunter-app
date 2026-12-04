import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

import { StylePicker } from './StylePicker';
import { MAP_STYLES } from './styles';

const open = () => {
  const onChange = vi.fn();
  const { container } = render(
    <StylePicker
      handle={null}
      style={MAP_STYLES[0] as (typeof MAP_STYLES)[number]}
      onChange={onChange}
      center={{ lat: 50.9375, lon: 6.9603 }}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: /style/i }));
  return { container, onChange };
};

describe('StylePicker', () => {
  it('opening it fetches no preview from the France / OpenTopoMap tile hosts', () => {
    const { container } = open();
    const urls = [...container.querySelectorAll<HTMLElement>('.cm-th')].map(
      (el) => el.style.backgroundImage
    );
    expect(urls).toHaveLength(MAP_STYLES.length);
    const hosts = urls.map((u) => {
      const src = /url\(["']?(.*?)["']?\)/.exec(u)?.[1] ?? '';
      return /^https?:/.test(src) ? new URL(src).hostname : null;
    });
    // Bundled previews have no host at all; nothing may point at the France / OpenTopoMap hosts.
    expect(hosts.filter((h) => h !== null && h !== 'tile.openstreetmap.org')).toEqual([]);
    // The OSM-hosted styles keep the live tile under the search centre.
    expect(hosts.filter((h) => h === 'tile.openstreetmap.org')).toHaveLength(3);
  });

  it('focuses the active style on open and closes on Escape', () => {
    const { onChange } = open();
    const active = screen.getAllByRole('button', { pressed: true })[0] as HTMLElement;
    expect(active).toHaveFocus();
    fireEvent.keyDown(active, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });
});
