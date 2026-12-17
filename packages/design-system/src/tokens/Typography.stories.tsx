import type { Meta, StoryObj } from '@storybook/react-vite';

const TEXT_SIZES = [
  'text-3xl',
  'text-2xl',
  'text-xl',
  'text-lg',
  'text-base',
  'text-sm',
  'text-xs',
];

const Typography = () => (
  <ul className="grid gap-3">
    {TEXT_SIZES.map((size) => (
      <li key={size} className={size}>
        {size}: Remote engineering jobs
      </li>
    ))}
  </ul>
);

const meta = {
  title: 'Tokens/Typography',
  component: Typography,
} satisfies Meta<typeof Typography>;

export default meta;

export const All: StoryObj<typeof meta> = {};
