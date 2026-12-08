import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';

import { TagInput, type TagInputProps } from '../TagInput';

const meta = {
  component: TagInput,
  tags: ['autodocs'],
  argTypes: { disabled: { control: 'boolean' }, max: { control: 'number' } },
} satisfies Meta<typeof TagInput>;
export default meta;
type Story = StoryObj<typeof TagInput>;

function Demo(args: Omit<TagInputProps, 'value' | 'onChange'> & { initial: string[] }) {
  const { initial, ...rest } = args;
  const [value, setValue] = useState<string[]>(initial);
  return <TagInput {...rest} value={value} onChange={setValue} aria-label="Job titles" />;
}

export const Default: Story = {
  args: { value: [], onChange: () => {}, placeholder: 'Add a title and press Enter' },
  render: (args) => <Demo {...args} initial={['Frontend Engineer']} />,
};

export const AtCap: Story = {
  args: { value: [], onChange: () => {}, max: 2 },
  render: (args) => <Demo {...args} initial={['Designer', 'Researcher']} />,
};
