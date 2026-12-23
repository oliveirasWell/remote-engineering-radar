import type { ComponentProps } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../cn.js';

const toast = cva(
  'fixed inset-x-4 bottom-4 z-50 m-0 mx-auto w-fit max-w-sm border bg-card px-3 py-2',
  {
    variants: {
      tone: {
        default: 'border-border text-foreground',
        destructive: 'border-destructive text-destructive',
      },
    },
    defaultVariants: { tone: 'default' },
  },
);

export const Toast = ({
  className,
  tone,
  ...props
}: ComponentProps<'p'> & VariantProps<typeof toast>) => (
  <p
    role={tone === 'destructive' ? 'alert' : 'status'}
    className={cn(toast({ tone }), className)}
    {...props}
  />
);
