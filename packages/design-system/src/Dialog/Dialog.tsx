'use client';

import type { ComponentProps } from 'react';
import { cn } from '../cn.js';
import { SheetBackdrop } from '../Sheet/SheetBackdrop.js';
import { SheetPanel } from '../Sheet/SheetPanel.js';
import { useDialog } from './use-dialog.js';

type DialogProps = Omit<
  ComponentProps<'section'>,
  'ref' | 'role' | 'onClick' | 'onKeyDown'
> & { onClose: () => void };

export const Dialog = ({ onClose, className, ...props }: DialogProps) => {
  const { ref, onKeyDown } = useDialog(onClose);

  return (
    <SheetBackdrop
      className="items-stretch md:items-center md:p-6"
      onClick={onClose}
      role="presentation"
    >
      <SheetPanel
        aria-modal="true"
        className={cn(
          'h-full max-h-none border-0 outline-none md:h-auto md:max-h-sheet-height md:border',
          className,
        )}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={onKeyDown}
        ref={ref}
        role="dialog"
        tabIndex={-1}
        {...props}
      />
    </SheetBackdrop>
  );
};
