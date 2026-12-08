import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { TagInput, type TagInputProps } from './TagInput';

function Harness(props: Partial<TagInputProps> & { initial?: string[] }) {
  const { initial = [], ...rest } = props;
  const [value, setValue] = useState<string[]>(initial);
  return (
    <>
      <TagInput value={value} onChange={setValue} aria-label="Titles" {...rest} />
      <output data-testid="out">{JSON.stringify(value)}</output>
    </>
  );
}
const out = () => screen.getByTestId('out').textContent;

describe('TagInput', () => {
  it('adds a chip on Enter and on comma, trimmed', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.type(screen.getByRole('textbox', { name: 'Titles' }), ' React Dev {Enter}Go,');
    expect(out()).toBe('["React Dev","Go"]');
    expect(screen.getByRole('textbox')).toHaveValue('');
  });

  it('ignores blanks and case-insensitive duplicates', async () => {
    const user = userEvent.setup();
    render(<Harness initial={['Go']} />);
    const box = screen.getByRole('textbox');
    await user.type(box, '   ,go{Enter}');
    expect(out()).toBe('["Go"]');
  });

  it('removes the last chip on Backspace only when the draft is empty', async () => {
    const user = userEvent.setup();
    render(<Harness initial={['a', 'b']} />);
    const box = screen.getByRole('textbox');
    await user.type(box, 'x{Backspace}');
    expect(out()).toBe('["a","b"]');
    await user.type(box, '{Backspace}');
    expect(out()).toBe('["a"]');
  });

  it('removes a chip through its labelled remove button', async () => {
    const user = userEvent.setup();
    render(<Harness initial={['a', 'b']} removeLabel={(t) => `Drop ${t}`} />);
    await user.click(screen.getByRole('button', { name: 'Drop a' }));
    expect(out()).toBe('["b"]');
  });

  it('defaults the remove label to the tag text', () => {
    render(<Harness initial={['Go']} />);
    expect(screen.getByRole('button', { name: 'Remove Go' })).toBeInTheDocument();
  });

  it('disables adding at the max cap', async () => {
    const user = userEvent.setup();
    render(<Harness initial={['a', 'b']} max={2} />);
    expect(screen.getByRole('textbox')).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Remove b' }));
    expect(screen.getByRole('textbox')).toBeEnabled();
  });

  it('never exceeds max even when the cap is reached mid-typing', async () => {
    const user = userEvent.setup();
    render(<Harness initial={['a']} max={2} />);
    await user.type(screen.getByRole('textbox'), 'b{Enter}');
    expect(out()).toBe('["a","b"]');
    expect(screen.getByRole('textbox')).toBeDisabled();
  });

  it('reports the uncommitted draft and commits it on blur when asked', async () => {
    const user = userEvent.setup();
    const onDraftChange = vi.fn();
    render(<Harness commitOnBlur onDraftChange={onDraftChange} />);
    await user.type(screen.getByRole('textbox'), 'Rust');
    expect(onDraftChange).toHaveBeenLastCalledWith('Rust');
    await user.tab();
    expect(out()).toBe('["Rust"]');
    expect(onDraftChange).toHaveBeenLastCalledWith('');
  });

  it('passes Enter on an empty draft through to onKeyDown', async () => {
    const user = userEvent.setup();
    const onKeyDown = vi.fn();
    render(<Harness onKeyDown={onKeyDown} />);
    await user.type(screen.getByRole('textbox'), '{Enter}');
    expect(onKeyDown).toHaveBeenCalledTimes(1);
  });

  it('does not remove chips while disabled', async () => {
    const user = userEvent.setup();
    render(<Harness initial={['a']} disabled />);
    await user.click(screen.getByRole('button', { name: 'Remove a' }));
    expect(out()).toBe('["a"]');
  });

  it('ignores Enter/comma/Backspace while an IME is composing: no chip, nothing forwarded', () => {
    const onKeyDown = vi.fn();
    render(<Harness initial={['a']} onKeyDown={onKeyDown} />);
    const box = screen.getByRole('textbox');
    fireEvent.change(box, { target: { value: 'ni' } });
    fireEvent.keyDown(box, { key: 'Enter', isComposing: true });
    fireEvent.keyDown(box, { key: ',', isComposing: true });
    expect(out()).toBe('["a"]');
    expect(onKeyDown).not.toHaveBeenCalled();
    // The same key outside composition commits as usual.
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(out()).toBe('["a","ni"]');
  });
});
