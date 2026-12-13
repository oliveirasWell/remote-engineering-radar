import type { ComponentProps } from 'react';
import { cn } from '../cn.js';

export const SheetBody = ({ className, ...props }: ComponentProps<'div'>) => (
  <div
    className={cn(
      'flex min-h-0 flex-1 flex-col overflow-y-auto p-3',
      className,
    )}
    {...props}
  />
);
