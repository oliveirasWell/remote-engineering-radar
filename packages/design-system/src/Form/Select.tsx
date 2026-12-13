import type { ComponentProps } from 'react';
import { cn } from '../cn.js';
import { CONTROL_CLASSES } from './constants.js';

export const Select = ({ className, ...props }: ComponentProps<'select'>) => (
  <select className={cn(CONTROL_CLASSES, className)} {...props} />
);
