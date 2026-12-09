// Full-size preview of the template thumbnails (#1684).
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderStepWith } from './test-support';

vi.mock('@ajh/translations', async () => (await import('./stubs')).translationsMock);
vi.mock('../../../samples', async () => (await import('./stubs')).samplesMock());

describe('StepTemplate full-size viewer', () => {
  it('opens a template large, steps to the next one, and returns focus on close', async () => {
    const user = userEvent.setup();
    const onTemplateChange = vi.fn();
    renderStepWith(onTemplateChange, vi.fn());

    const openers = screen.getAllByRole('button', { name: 'documentViewer.openNamed' });
    expect(openers.length).toBeGreaterThan(1);
    const first = openers[0] as HTMLElement;
    await user.click(first);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(screen.getAllByRole('img').some((i) => i.getAttribute('src'))).toBe(true);
    const title = screen.getByRole('heading', { level: 2 }).textContent;

    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('heading', { level: 2 }).textContent).not.toBe(title);

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(first).toHaveFocus();
    // Looking is not choosing.
    expect(onTemplateChange).not.toHaveBeenCalled();
  });
});
