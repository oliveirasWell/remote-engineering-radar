import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../cn.js';

const recipe = cva(
  'inline-flex cursor-pointer items-center justify-center gap-2 border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50',
  {
    variants: {
      // Declared before `variant` so that `link` can drop the box.
      size: {
        default: 'min-h-touch px-3 py-2',
        icon: 'size-touch',
      },
      variant: {
        default:
          'border-border bg-background text-foreground hover:bg-muted disabled:hover:bg-background',
        primary:
          'border-primary bg-primary text-primary-foreground hover:border-transparent hover:bg-primary/90 disabled:hover:border-primary disabled:hover:bg-primary',
        destructive:
          'border-destructive bg-background text-destructive hover:bg-muted disabled:hover:bg-background',
        link: 'min-h-0 border-0 bg-transparent p-0 text-muted-foreground underline',
      },
    },
    defaultVariants: { size: 'default', variant: 'default' },
  },
);

export type ButtonVariantProps = VariantProps<typeof recipe> & {
  className?: string;
};

export const buttonVariants = ({
  className,
  ...variants
}: ButtonVariantProps = {}) => cn(recipe(variants), className);
