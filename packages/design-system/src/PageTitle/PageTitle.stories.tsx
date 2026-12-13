import type { Meta, StoryObj } from '@storybook/react-vite';
import { PageTitle } from './PageTitle.js';

const meta = {
  component: PageTitle,
  args: { children: 'Remote jobs' },
} satisfies Meta<typeof PageTitle>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const HeadingOne: Story = { args: { as: 'h1' } };
export const PanelShadow: Story = { args: { shadow: 'panel' } };
