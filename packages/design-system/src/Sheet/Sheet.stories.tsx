import type { Meta, StoryObj } from '@storybook/react-vite';
import { SheetBackdrop } from './SheetBackdrop.js';
import { SheetBody } from './SheetBody.js';
import { SheetHeader } from './SheetHeader.js';
import { SheetPanel } from './SheetPanel.js';

const meta = {
  title: 'Sheet',
  component: SheetPanel,
} satisfies Meta<typeof SheetPanel>;

export default meta;

export const BottomSheet: StoryObj<typeof meta> = {
  render: () => (
    <SheetBackdrop>
      <SheetPanel aria-label="Filters">
        <SheetHeader>Filters</SheetHeader>
        <SheetBody>Remote only</SheetBody>
      </SheetPanel>
    </SheetBackdrop>
  ),
};
