// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Button } from './Button';
import { buttonVariants } from './button-variants';

const LABEL = 'Save';

afterEach(cleanup);

const renderButton = (props: Parameters<typeof Button>[0] = {}) => {
  render(<Button {...props}>{LABEL}</Button>);
  return screen.getByRole('button', { name: LABEL });
};

describe('Button', () => {
  it('has a touch-sized, bordered default style', () => {
    expect(renderButton()).toHaveClass('min-h-touch', 'border-border');
  });

  it.each([
    ['primary', 'bg-primary'],
    ['destructive', 'text-destructive'],
    ['link', 'underline'],
  ] as const)('styles the %s variant', (variant, className) => {
    expect(renderButton({ variant })).toHaveClass(className);
  });

  it('hides the primary border on hover so it does not frame the fill', () => {
    expect(renderButton({ variant: 'primary' })).toHaveClass(
      'hover:border-transparent',
      'disabled:hover:border-primary',
    );
  });

  it('drops the box of a link variant', () => {
    const button = renderButton({ variant: 'link' });

    expect(button).toHaveClass('p-0');
    expect(button).not.toHaveClass('px-3', 'min-h-touch');
  });

  it('is square at the icon size', () => {
    expect(renderButton({ size: 'icon' })).toHaveClass('size-touch');
  });

  it('forwards native behavior', () => {
    const onClick = vi.fn();
    fireEvent.click(renderButton({ onClick }));

    expect(onClick).toHaveBeenCalledOnce();
  });

  it('lets a caller class override a default when styling a link', () => {
    expect(buttonVariants({ className: 'px-8' }).split(' ')).not.toContain(
      'px-3',
    );
  });
});
