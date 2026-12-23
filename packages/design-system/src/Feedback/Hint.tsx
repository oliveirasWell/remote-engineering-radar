import type { ComponentProps } from 'react';
import { cn } from '../cn.js';

export const Hint = ({ className, ...props }: ComponentProps<'p'>) => (
  <p className={cn('m-0 text-muted-foreground', className)} {...props} />
);
