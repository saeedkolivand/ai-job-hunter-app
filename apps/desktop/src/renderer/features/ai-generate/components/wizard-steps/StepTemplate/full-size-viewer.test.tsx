// Full-size preview of the template thumbnails (#1684).
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { type TemplateId, TEMPLATES } from '@/lib/generate';

import { StepTemplate } from './index';
import { renderStepWith } from './test-support';

vi.mock('@ajh/translations', async () => (await import('./stubs')).translationsMock);
vi.mock('../../../samples', async () => (await import('./stubs')).samplesMock());

describe('StepTemplate full-size viewer', () => {
  it('opens a template large, steps to the next one, and returns focus on close', async () => {
    const user = userEvent.setup();
    const onTemplateChange = vi.fn();
    renderStepWith(onTemplateChange, vi.fn());

    const openers = screen.getAllByRole('button', { name: /^documentViewer\.openNamed/ });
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

  it('names each opener after its template', () => {
    renderStepWith(vi.fn(), vi.fn());
    expect(screen.getByRole('button', { name: /openNamed.*ATS Classic/ })).toBeInTheDocument();
  });

  it('selects the EXACT template shown, then swaps the action for the Selected marker', async () => {
    const user = userEvent.setup();
    const onTemplateChange = vi.fn();
    const onAtsModeChange = vi.fn();
    const { rerender } = renderStepWith(onTemplateChange, onAtsModeChange, {
      templateId: 'classic',
    });
    const openers = screen.getAllByRole('button', { name: /^documentViewer\.openNamed/ });
    await user.click(openers[0] as HTMLElement);
    // First template is the selected one → marker, no action.
    expect(screen.getByText('documentViewer.selected')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'documentViewer.useTemplate' })).toBeNull();

    await user.keyboard('{ArrowRight}');
    const shown = screen.getByRole('heading', { level: 2 }).textContent;
    const expected = Object.values(TEMPLATES).find((tpl) => tpl.name === shown);
    expect(expected).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'documentViewer.useTemplate' }));
    expect(onTemplateChange).toHaveBeenCalledTimes(1);
    expect(onTemplateChange).toHaveBeenCalledWith(expected?.id);

    // The host applies the pick → the viewer shows the marker instead of the action.
    rerender(
      <StepTemplate
        templateId={expected?.id as TemplateId}
        atsMode={false}
        onTemplateChange={onTemplateChange}
        onAtsModeChange={onAtsModeChange}
      />
    );
    expect(screen.getByText('documentViewer.selected')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'documentViewer.useTemplate' })).toBeNull();
  });
});
