import { Button as HeadlessButton } from '@headlessui/react';
import { cva, type VariantProps } from 'class-variance-authority';
import { ComponentPropsWithoutRef, forwardRef } from 'react';

import { cn } from '../../utils';

const buttonVariants = cva(
  'focus-visible:outline-primary inline-flex cursor-pointer items-center justify-center rounded-full font-semibold whitespace-nowrap transition-[background-color,color,opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50',
  {
    variants: {
      variant: {
        default:
          'text-primary-foreground bg-primary border-0 hover:brightness-105',
        secondary:
          'bg-background-input text-foreground hover:bg-border-input border-0',
        tertiary:
          'bg-background-tertiary text-foreground hover:bg-background-input border-0',
        noShadow:
          'text-primary-foreground bg-primary border-0 hover:brightness-105',
        text: 'text-foreground-secondary hover:text-foreground hover:bg-background-tertiary bg-transparent',
        ghost:
          'text-foreground border-border hover:bg-background-tertiary border bg-transparent',
      },
      size: {
        default: 'h-10 px-4 py-2 text-sm',
        sm: 'h-9 px-3.5 text-sm',
        xs: 'h-8 px-3 text-xs',
        lg: 'h-11 px-6 text-sm',
        icon: 'size-10 justify-center',
        'icon-sm': 'size-8 justify-center',
        flexible: 'h-auto',
      },
      intent: {
        danger: 'bg-accent-red border-0 text-white hover:brightness-110',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

type ButtonProps = ComponentPropsWithoutRef<'button'> &
  VariantProps<typeof buttonVariants> & {
    as?: 'button' | 'div';
  };

export const Button = forwardRef<HTMLElement, ButtonProps>(function Button(
  { variant, size, intent, className, children, type, as = 'button', ...rest },
  ref,
) {
  return (
    <HeadlessButton
      as={as}
      ref={ref}
      className={cn(buttonVariants({ variant, size, intent, className }))}
      type={as === 'button' ? (type ?? 'button') : undefined}
      {...(rest as Record<string, unknown>)}
    >
      {children}
    </HeadlessButton>
  );
});
