import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { type LocationTag, LocationTagInput } from './LocationTagInput';

const fetchSuggestions = async (q: string) => [{ display: `${q} City`, countryCode: 'de' }];

function Harness({ initial = [], max }: { initial?: LocationTag[]; max?: number }) {
  const [value, setValue] = useState<LocationTag[]>(initial);
  return (
    <>
      <LocationTagInput
        value={value}
        onChange={setValue}
        max={max}
        placeholder="Add place"
        onFetchSuggestions={fetchSuggestions}
      />
      <output data-testid="out">{JSON.stringify(value)}</output>
    </>
  );
}

describe('LocationTagInput', () => {
  it('adds a picked suggestion as a chip keeping its countryCode', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: /Add place/ }));
    await user.type(await screen.findByPlaceholderText('Search city or postcode…'), 'Ber');
    await user.click(await screen.findByText('Ber City'));
    expect(screen.getByTestId('out').textContent).toBe(
      JSON.stringify([{ location: 'Ber City', countryCode: 'de' }])
    );
    expect(screen.getByRole('button', { name: 'Remove Ber City' })).toBeInTheDocument();
  });

  it('removes a chip', async () => {
    const user = userEvent.setup();
    render(<Harness initial={[{ location: 'Berlin', countryCode: 'de' }]} />);
    await user.click(screen.getByRole('button', { name: 'Remove Berlin' }));
    expect(screen.getByTestId('out').textContent).toBe('[]');
  });

  it('ignores a duplicate pick', async () => {
    const user = userEvent.setup();
    const initial = [{ location: 'Ber City', countryCode: 'de' }];
    render(<Harness initial={initial} />);
    await user.click(screen.getByRole('button', { name: /Add place/ }));
    await user.type(await screen.findByPlaceholderText('Search city or postcode…'), 'Ber');
    await user.click(await screen.findByText('Ber City'));
    expect(screen.getByTestId('out').textContent).toBe(JSON.stringify(initial));
  });

  it('disables the picker at the cap', () => {
    render(<Harness initial={[{ location: 'A' }, { location: 'B' }]} max={2} />);
    expect(screen.getByRole('button', { name: /Add place/ })).toBeDisabled();
  });
});
