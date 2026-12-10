import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { DocumentViewer, type ViewerItem } from './index';

vi.mock('@ajh/translations', () => ({
  useTranslation: () => ({
    t: (k: string, o?: Record<string, unknown>) => (o ? `${k} ${JSON.stringify(o)}` : k),
  }),
}));

const ITEMS: ViewerItem[] = [
  { id: 'a', title: 'Alpha', pages: ['a1.svg', 'a2.svg'] },
  { id: 'b', title: 'Beta', pages: ['b1.svg'] },
  { id: 'c', title: 'Gamma', pages: ['c1.svg'] },
];

function Harness({ items = ITEMS, start = 0 }: { items?: ViewerItem[]; start?: number }) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(start);
  return (
    <>
      <button onClick={() => setOpen(true)}>opener</button>
      <DocumentViewer
        open={open}
        onClose={() => setOpen(false)}
        items={items}
        index={index}
        onIndexChange={setIndex}
      />
    </>
  );
}

async function openViewer(user: ReturnType<typeof userEvent.setup>) {
  if (!screen.queryByText('opener')) render(<Harness />);
  await user.click(screen.getByText('opener'));
  return screen.findByRole('dialog');
}

describe('DocumentViewer', () => {
  it('shows every page of the current item and announces the position', async () => {
    const user = userEvent.setup();
    await openViewer(user);
    expect(screen.getAllByRole('img')).toHaveLength(2);
    expect(screen.getByText(/documentViewer\.position.*"current":1,"total":3/)).toBeInTheDocument();
  });

  it('pages with the buttons and disables them at the ends', async () => {
    const user = userEvent.setup();
    await openViewer(user);
    expect(screen.getByRole('button', { name: 'documentViewer.previous' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'documentViewer.next' }));
    expect(screen.getByRole('heading', { name: 'Beta' })).toBeInTheDocument();
    expect(screen.getAllByRole('img')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'documentViewer.next' }));
    expect(screen.getByRole('button', { name: 'documentViewer.next' })).toBeDisabled();
  });

  it('pages with the arrow keys and stops at the ends', async () => {
    const user = userEvent.setup();
    await openViewer(user);
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('heading', { name: 'Alpha' })).toBeInTheDocument();
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
    expect(screen.getByRole('heading', { name: 'Gamma' })).toBeInTheDocument();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('heading', { name: 'Beta' })).toBeInTheDocument();
  });

  it('hides paging for a single item', async () => {
    const user = userEvent.setup();
    render(<Harness items={[ITEMS[0] as ViewerItem]} />);
    await user.click(screen.getByText('opener'));
    expect(screen.queryByRole('button', { name: 'documentViewer.next' })).toBeNull();
  });

  it('zooms with buttons and keys, and resets to fit-to-width', async () => {
    const user = userEvent.setup();
    await openViewer(user);
    const img = () => screen.getAllByRole('img')[0] as HTMLElement;
    const width = () => (img().closest('[style*="width"]') as HTMLElement).style.width;
    expect(width()).toBe('100%');
    await user.click(screen.getByRole('button', { name: 'documentViewer.zoomIn' }));
    expect(width()).toBe('125%');
    await user.keyboard('+');
    expect(width()).toBe('150%');
    await user.keyboard('-');
    await user.keyboard('-');
    expect(width()).toBe('100%');
    await user.click(screen.getByRole('button', { name: 'documentViewer.zoomIn' }));
    await user.click(screen.getByRole('button', { name: 'documentViewer.zoomReset' }));
    expect(width()).toBe('100%');
    await user.keyboard('+0');
    expect(width()).toBe('100%');
  });

  it('keeps the zoom while paging and clamps at the limits', async () => {
    const user = userEvent.setup();
    await openViewer(user);
    for (let i = 0; i < 20; i++) fireEvent.keyDown(window, { key: '+' });
    expect(screen.getByRole('button', { name: 'documentViewer.zoomIn' })).toBeDisabled();
    await user.keyboard('{ArrowRight}');
    expect(
      (screen.getAllByRole('img')[0]?.closest('[style*="width"]') as HTMLElement).style.width
    ).toBe('400%');
  });

  it('closes on Escape and the close button, returning focus to the opener', async () => {
    const user = userEvent.setup();
    await openViewer(user);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('opener')).toHaveFocus();

    await openViewer(user);
    await user.click(screen.getByRole('button', { name: 'documentViewer.close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('opener')).toHaveFocus();
  });

  it('shows an empty message for an item without pages', async () => {
    const user = userEvent.setup();
    render(<Harness items={[{ id: 'x', title: 'X', pages: [] }]} />);
    await user.click(screen.getByText('opener'));
    expect(screen.getByText('documentViewer.empty')).toBeInTheDocument();
  });

  it('does not swallow arrows when the zoomed region can be panned', async () => {
    const user = userEvent.setup();
    await openViewer(user);
    await user.keyboard('+');
    const region = screen.getByRole('region');
    // jsdom does no layout: fake the horizontal overflow zooming produces.
    Object.defineProperty(region, 'scrollWidth', { configurable: true, value: 900 });
    Object.defineProperty(region, 'clientWidth', { configurable: true, value: 400 });
    region.focus();
    const ev = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
    region.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
    expect(screen.getByRole('heading', { name: 'Alpha' })).toBeInTheDocument();
  });

  it('leaves arrows alone with a single item', async () => {
    const user = userEvent.setup();
    render(<Harness items={[ITEMS[0] as ViewerItem]} />);
    await user.click(screen.getByText('opener'));
    const ev = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
    window.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
  });

  it('announces the title with the position and renders item actions', async () => {
    const user = userEvent.setup();
    render(
      <DocumentViewer
        open
        onClose={() => undefined}
        items={ITEMS}
        index={1}
        onIndexChange={() => undefined}
        renderActions={(it) => <span>act-{it.id}</span>}
      />
    );
    expect(screen.getByText(/documentViewer\.announce.*"title":"Beta"/)).toBeInTheDocument();
    expect(screen.getByText('act-b')).toBeInTheDocument();
    void user;
  });
});
