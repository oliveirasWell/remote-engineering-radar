import type { Meta, StoryObj } from '@storybook/react-vite';

const COLOR_TOKENS = [
  'background',
  'foreground',
  'card',
  'card-foreground',
  'primary',
  'primary-foreground',
  'secondary',
  'secondary-foreground',
  'muted',
  'muted-foreground',
  'accent',
  'accent-foreground',
  'border',
  'input',
  'ring',
  'destructive',
  'success',
  'warning',
  'overlay',
  'placeholder',
];

const Colors = () => (
  <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
    {COLOR_TOKENS.map((token) => (
      <li key={token}>
        <div
          className="h-16 border border-border"
          style={{ background: `var(--${token})` }}
        />
        <code className="text-sm">--{token}</code>
      </li>
    ))}
  </ul>
);

const meta = {
  title: 'Tokens/Colors',
  component: Colors,
} satisfies Meta<typeof Colors>;

export default meta;

export const All: StoryObj<typeof meta> = {};
