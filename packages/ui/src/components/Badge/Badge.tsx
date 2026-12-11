import { cva, VariantProps } from 'class-variance-authority';
import { ComponentProps, FC, ReactNode } from 'react';

import { cn } from '../../utils';

const badgeVariants = cva(
  'inline-flex items-center justify-center border whitespace-nowrap',
  {
    variants: {
      variant: {
        dot: 'size-2.5 rounded-full border-transparent',
        pill: 'rounded-full px-2.5 py-0.5 text-xs font-semibold',
      },
      color: {
        green: '',
        cyan: '',
        orange: '',
        red: '',
        yellow: '',
        purple: '',
        blue: '',
        secondary: '',
        inverted: '',
      },
      animated: {
        true: 'animate-pulse',
        false: '',
      },
    },
    compoundVariants: [
      {
        variant: 'dot',
        color: 'green',
        className: 'bg-accent-green',
      },
      {
        variant: 'dot',
        color: 'cyan',
        className: 'bg-accent-cyan',
      },
      {
        variant: 'dot',
        color: 'orange',
        className: 'bg-accent-orange',
      },
      {
        variant: 'dot',
        color: 'red',
        className: 'bg-accent-red',
      },
      {
        variant: 'dot',
        color: 'yellow',
        className: 'bg-accent-yellow',
      },
      {
        variant: 'dot',
        color: 'purple',
        className: 'bg-accent-purple',
      },
      {
        variant: 'dot',
        color: 'blue',
        className: 'bg-accent-blue',
      },
      {
        variant: 'pill',
        color: 'secondary',
        className:
          'text-foreground-secondary border-white/[0.08] bg-white/[0.05]',
      },
      {
        variant: 'pill',
        color: 'inverted',
        className: 'text-foreground border-white/[0.12] bg-white/[0.1]',
      },
      {
        variant: 'pill',
        color: 'green',
        className:
          'border-accent-green/30 bg-accent-green/14 text-accent-green',
      },
      {
        variant: 'pill',
        color: 'cyan',
        className: 'border-accent-cyan/30 bg-accent-cyan/14 text-accent-cyan',
      },
      {
        variant: 'pill',
        color: 'orange',
        className:
          'border-accent-orange/30 bg-accent-orange/14 text-accent-orange',
      },
      {
        variant: 'pill',
        color: 'red',
        className: 'border-accent-red/30 bg-accent-red/14 text-accent-red',
      },
      {
        variant: 'pill',
        color: 'yellow',
        className:
          'border-accent-yellow/30 bg-accent-yellow/14 text-accent-yellow',
      },
      {
        variant: 'pill',
        color: 'purple',
        className:
          'border-accent-purple/30 bg-accent-purple/14 text-accent-purple',
      },
      {
        variant: 'pill',
        color: 'blue',
        className: 'border-accent-blue/30 bg-accent-blue/14 text-accent-blue',
      },
    ],
    defaultVariants: {
      variant: 'dot',
      color: 'green',
      animated: false,
    },
  },
);

type BadgeProps = Omit<ComponentProps<'span'>, 'children'> &
  VariantProps<typeof badgeVariants> & {
    children?: ReactNode;
  };

export const Badge: FC<BadgeProps> = ({
  children,
  className,
  variant,
  color,
  animated,
  ...props
}) => {
  if ((variant ?? 'dot') === 'dot' && children) {
    throw new Error('Badge variant "dot" does not support children');
  }

  return (
    <span
      className={cn(badgeVariants({ variant, color, animated, className }))}
      {...props}
    >
      {children}
    </span>
  );
};
