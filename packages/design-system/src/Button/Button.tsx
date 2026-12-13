import type { ComponentProps } from 'react';
import { buttonVariants, type ButtonVariantProps } from './button-variants.js';

export const Button = ({
  className,
  size,
  variant,
  ...props
}: ComponentProps<'button'> & ButtonVariantProps) => (
  <button className={buttonVariants({ className, size, variant })} {...props} />
);
