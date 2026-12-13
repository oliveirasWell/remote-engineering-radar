import type { ComponentProps } from 'react';
import { cn } from '../cn.js';
import { CONTROL_CLASSES } from './constants.js';

export const Textarea = ({
  className,
  ...props
}: ComponentProps<'textarea'>) => (
  <textarea
    className={cn(CONTROL_CLASSES, 'min-h-28 resize-y', className)}
    {...props}
  />
);
