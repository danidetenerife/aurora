import { Button as HeadlessButton } from '@headlessui/react';
import { cva, type VariantProps } from 'class-variance-authority';
import { ComponentPropsWithoutRef, forwardRef } from 'react';

import { cn } from '../../utils';

const buttonVariants = cva(
  'focus-visible:outline-primary inline-flex cursor-pointer items-center justify-center rounded-xl font-semibold whitespace-nowrap transition-all duration-200 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50',
  {
    variants: {
      variant: {
        default:
          'text-primary-foreground bg-primary border-primary/80 border shadow-[0_6px_18px_rgba(20,216,163,0.25)] hover:brightness-110',
        secondary:
          'bg-card/90 text-foreground hover:bg-background-tertiary border border-white/[0.1] hover:border-white/[0.18]',
        tertiary:
          'text-foreground border border-white/[0.08] bg-white/[0.05] hover:bg-white/[0.1]',
        noShadow:
          'text-primary-foreground bg-primary border-primary/80 border hover:brightness-110',
        text: 'text-foreground-secondary hover:text-foreground bg-transparent hover:bg-white/[0.06]',
        ghost:
          'text-foreground border border-white/[0.12] bg-transparent hover:bg-white/[0.07]',
      },
      size: {
        default: 'h-10 px-4 py-2 text-sm',
        sm: 'h-9 px-3.5 text-sm',
        xs: 'h-8 px-2.5 text-xs',
        lg: 'h-11 px-6 text-sm',
        icon: 'size-10 justify-center',
        'icon-sm': 'size-8 justify-center',
        flexible: 'h-auto',
      },
      intent: {
        danger:
          'bg-accent-red/90 border-accent-red/70 hover:bg-accent-red text-white shadow-none',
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
