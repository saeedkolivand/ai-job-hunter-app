import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';

import {
  type LocationTag,
  LocationTagInput,
  type LocationTagInputProps,
} from '../LocationTagInput';

const meta = {
  component: LocationTagInput,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Several geocoded places as removable chips, built on `LocationInput`. The stories use a static stub so the published Storybook never issues live geocoding traffic.',
      },
    },
  },
} satisfies Meta<typeof LocationTagInput>;
export default meta;
type Story = StoryObj<typeof LocationTagInput>;

const stub = async (query: string) =>
  ['Berlin, Germany', 'Hamburg, Germany', 'Paris, France']
    .filter((d) => d.toLowerCase().includes(query.toLowerCase()))
    .map((display) => ({ display, countryCode: display.endsWith('France') ? 'fr' : 'de' }));

function Demo(args: Omit<LocationTagInputProps, 'value' | 'onChange'>) {
  const [value, setValue] = useState<LocationTag[]>([
    { location: 'Berlin, Germany', countryCode: 'de' },
  ]);
  return <LocationTagInput {...args} value={value} onChange={setValue} />;
}

export const Default: Story = {
  args: { value: [], onChange: () => {}, onFetchSuggestions: stub },
  render: (args) => <Demo {...args} placeholder="Add a location" max={3} />,
};
