import type { ComponentProps } from 'react';
import { cn } from '../cn.js';

export const Alert = ({ className, ...props }: ComponentProps<'div'>) => (
  <div
    role="alert"
    className={cn(
      'flex items-center justify-between gap-3 border border-destructive px-3 py-2 text-destructive',
      className,
    )}
    {...props}
  />
);
