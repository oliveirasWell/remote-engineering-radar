import type { ComponentProps } from 'react';
import { cn } from '../cn.js';
import { CONTROL_CLASSES } from './constants.js';

export const Input = ({ className, ...props }: ComponentProps<'input'>) => (
  <input className={cn(CONTROL_CLASSES, className)} {...props} />
);
