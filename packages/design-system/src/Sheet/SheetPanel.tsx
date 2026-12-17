import type { ComponentProps } from 'react';
import { cn } from '../cn.js';

export const SheetPanel = ({
  className,
  ...props
}: ComponentProps<'section'>) => (
  <section
    className={cn(
      'flex max-h-sheet-height w-full flex-col border border-border bg-card safe-area-pad md:max-w-136',
      className,
    )}
    {...props}
  />
);
