import type { ComponentProps } from 'react';
import { cn } from '../cn.js';

export const FormField = ({ className, ...props }: ComponentProps<'div'>) => (
  <div className={cn('grid gap-1', className)} {...props} />
);
