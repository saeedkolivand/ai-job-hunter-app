import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CompanyLink } from './index';

const navigate = vi.fn();
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigate }));

describe('CompanyLink', () => {
  it('opens the company page by name', async () => {
    render(<CompanyLink name=" Zeta Systems " />);
    await userEvent.click(screen.getByRole('button', { name: /Zeta Systems/ }));
    expect(navigate).toHaveBeenCalledWith({
      to: '/companies/name/$name',
      params: { name: 'Zeta Systems' },
    });
  });

  it('renders plain text for a blank name', () => {
    render(<CompanyLink name="  " />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
