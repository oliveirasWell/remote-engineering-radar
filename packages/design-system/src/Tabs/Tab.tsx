import type { ComponentProps } from 'react';
import { cn } from '../cn.js';

export const Tab = ({
  className,
  'aria-selected': selected,
  ...props
}: ComponentProps<'button'> & { 'aria-selected': boolean }) => (
  <button
    type="button"
    role="tab"
    aria-selected={selected}
    tabIndex={selected ? 0 : -1}
    className={cn(
      'min-h-touch cursor-pointer border-b-2 border-transparent px-3 text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring aria-selected:border-primary aria-selected:font-semibold aria-selected:text-foreground',
      className,
    )}
    {...props}
  />
);
