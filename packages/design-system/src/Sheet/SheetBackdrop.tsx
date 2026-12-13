import type { ComponentProps } from 'react';
import { cn } from '../cn.js';

export const SheetBackdrop = ({
  className,
  ...props
}: ComponentProps<'div'>) => (
  <div
    className={cn(
      'fixed inset-0 z-40 flex items-end justify-center bg-overlay md:items-center',
      className,
    )}
    {...props}
  />
);
