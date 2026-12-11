import { cva, VariantProps } from 'class-variance-authority';
import { ComponentProps, FC, ReactNode } from 'react';

import { cn } from '../../utils';

const boxVariants = cva(
  'text-foreground flex h-full w-full rounded-2xl border border-white/[0.07] p-4 transition-colors',
  {
    variants: {
      variant: {
        primary: 'bg-card/90',
        secondary: 'bg-background-secondary/90',
        tertiary: 'bg-card/85',
        warning:
          'bg-accent-orange/12 border-accent-orange/40 ring-accent-orange/30 ring-1 ring-inset',
      },
      shadow: {
        default: 'shadow-[0_10px_28px_-14px_rgba(0,0,0,0.55)]',
        none: 'shadow-none',
      },
    },
    defaultVariants: {
      variant: 'primary',
      shadow: 'default',
    },
  },
);

type BoxProps = ComponentProps<'div'> &
  VariantProps<typeof boxVariants> & {
    children: ReactNode;
  };

export const Box: FC<BoxProps> = ({
  children,
  className,
  variant,
  shadow,
  ...props
}) => (
  <div className={cn(boxVariants({ variant, shadow, className }))} {...props}>
    {children}
  </div>
);
