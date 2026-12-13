import type { ComponentProps } from 'react';
import { cn } from '../cn.js';

export const SheetHeader = ({
  className,
  ...props
}: ComponentProps<'header'>) => (
  <header
    className={cn(
      'flex items-center justify-between gap-3 border-b border-border px-4 py-3',
      className,
    )}
    {...props}
  />
);
