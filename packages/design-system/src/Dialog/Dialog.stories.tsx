import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '../Button/Button.js';
import { SheetBody } from '../Sheet/SheetBody.js';
import { SheetHeader } from '../Sheet/SheetHeader.js';
import { Dialog } from './Dialog.js';

const Demo = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open dialog</Button>
      {open ? (
        <Dialog aria-label="Filters" onClose={() => setOpen(false)}>
          <SheetHeader>
            Filters
            <Button onClick={() => setOpen(false)}>Close</Button>
          </SheetHeader>
          <SheetBody>Press Escape or click outside to close.</SheetBody>
        </Dialog>
      ) : null}
    </>
  );
};

const meta = {
  title: 'Dialog',
  component: Demo,
} satisfies Meta<typeof Demo>;

export default meta;

export const Modal: StoryObj<typeof meta> = {};
