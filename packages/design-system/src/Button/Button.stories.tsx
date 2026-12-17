import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from './Button.js';
import { buttonVariants } from './button-variants.js';

const meta = {
  component: Button,
  args: { children: 'Save' },
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Primary: Story = { args: { variant: 'primary' } };
export const Destructive: Story = { args: { variant: 'destructive' } };
export const Link: Story = { args: { variant: 'link' } };
export const Icon: Story = {
  args: { size: 'icon', 'aria-label': 'Close', children: '×' },
};
export const Disabled: Story = { args: { disabled: true } };
export const AsAnchor: Story = {
  render: ({ children }) => (
    <a className={buttonVariants({ variant: 'primary' })} href="#jobs">
      {children}
    </a>
  ),
};
