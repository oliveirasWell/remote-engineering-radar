import type { Meta, StoryObj } from '@storybook/react-vite';

const SPACING_STEPS = [1, 2, 3, 4, 6, 8, 11, 12, 16];
const REM_PER_STEP = 0.25;

const Spacing = () => (
  <>
    <p className="mb-4">
      Spacing is the Tailwind scale. `touch` (44px) is the minimum control
      height.
    </p>
    <ul className="grid gap-2">
      {SPACING_STEPS.map((step) => (
        <li key={step} className="flex items-center gap-3">
          <code className="w-32 text-sm">
            {step} = {step * REM_PER_STEP}rem
          </code>
          <span
            className="h-4 bg-primary"
            style={{ width: `${step * REM_PER_STEP}rem` }}
          />
        </li>
      ))}
    </ul>
  </>
);

const meta = {
  title: 'Tokens/Spacing',
  component: Spacing,
} satisfies Meta<typeof Spacing>;

export default meta;

export const Scale: StoryObj<typeof meta> = {};
