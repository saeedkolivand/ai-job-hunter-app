import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { RoleFilter } from './index';

vi.mock('@ajh/translations', () => ({ useTranslation: () => ({ t: (k: string) => k }) }));

const roles = [
  { id: 'a', title: 'Fullstack' },
  { id: 'b', title: 'Data' },
];

describe('RoleFilter', () => {
  it('renders nothing with fewer than two base résumés', () => {
    const { container } = render(
      <RoleFilter roles={roles.slice(0, 1)} selected={null} onChange={vi.fn()} />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('shows every role pressed by default and toggles one off', async () => {
    const onChange = vi.fn();
    render(<RoleFilter roles={roles} selected={null} onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'Fullstack' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await userEvent.click(screen.getByRole('button', { name: 'Data' }));
    expect(onChange).toHaveBeenCalledWith(['a']);
  });
});

describe('RoleFilter — stale selection', () => {
  it('treats a selection naming only a deleted role as all, and toggling deselects just that role', async () => {
    const onChange = vi.fn();
    const three = [...roles, { id: 'c', title: 'Backend' }];
    // selection was ['a']; 'a' is then deleted
    render(<RoleFilter roles={three.slice(1)} selected={['a']} onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'Data' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Backend' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Data' }));
    expect(onChange).toHaveBeenCalledWith(['c']);
  });
});
