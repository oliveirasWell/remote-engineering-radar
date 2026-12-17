import type { Meta, StoryObj } from '@storybook/react-vite';
import { FormField } from './FormField.js';
import { Input } from './Input.js';
import { Label } from './Label.js';
import { Select } from './Select.js';
import { Textarea } from './Textarea.js';

const meta = {
  title: 'Form',
  component: Input,
} satisfies Meta<typeof Input>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Fields: Story = {
  render: () => (
    <form className="grid max-w-md gap-4">
      <FormField>
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" placeholder="you@example.com" />
      </FormField>
      <FormField>
        <Label htmlFor="area">Area</Label>
        <Select id="area">
          <option>Frontend</option>
          <option>Backend</option>
        </Select>
      </FormField>
      <FormField>
        <Label htmlFor="notes">Notes</Label>
        <Textarea id="notes" />
      </FormField>
    </form>
  ),
};

export const Disabled: Story = {
  args: { disabled: true, 'aria-label': 'Email' },
};
