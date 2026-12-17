import type { Meta, StoryObj } from '@storybook/react-vite';
import { Alert } from './Alert.js';
import { Hint } from './Hint.js';
import { Toast } from './Toast.js';

const meta = {
  title: 'Feedback',
  component: Toast,
  args: { children: 'Saved' },
} satisfies Meta<typeof Toast>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Neutral: Story = {};
export const Destructive: Story = {
  args: { tone: 'destructive', children: 'Could not save' },
};
export const Inline: Story = {
  render: () => (
    <div className="grid gap-3">
      <Hint>Nothing here yet.</Hint>
      <Alert>Could not load jobs.</Alert>
    </div>
  ),
};
