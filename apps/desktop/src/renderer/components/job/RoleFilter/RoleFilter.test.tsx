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
