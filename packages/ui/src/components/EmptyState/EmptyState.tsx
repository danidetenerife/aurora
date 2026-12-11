import { cva, VariantProps } from 'class-variance-authority';
import { ComponentProps, FC, ReactNode } from 'react';

import { cn } from '../../utils';

const emptyStateVariants = cva(
  'flex flex-col items-center justify-center text-center',
  {
    variants: {
      size: {
        sm: 'gap-2 p-4',
        default: 'gap-4 p-8',
        lg: 'gap-6 p-12',
      },
    },
    defaultVariants: {
      size: 'default',
    },
  },
);

type EmptyStateProps = Omit<ComponentProps<'div'>, 'title'> &
  VariantProps<typeof emptyStateVariants> & {
    icon?: ReactNode;
    title: string;
    description?: string;
    action?: ReactNode;
  };

export const EmptyState: FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  size,
  className,
  ...props
}) => (
  <div
    data-testid="empty-state"
    className={cn(emptyStateVariants({ size, className }))}
    {...props}
  >
    {icon && (
      <div className="bg-card/90 text-primary/90 flex size-16 items-center justify-center rounded-2xl border border-white/[0.08] shadow-[0_12px_28px_-12px_rgba(0,0,0,0.65)]">
        {icon}
      </div>
    )}
    <div className="flex max-w-md flex-col gap-1.5">
      <h3 className="font-heading text-foreground text-xl font-semibold tracking-tight">
        {title}
      </h3>
      {description && (
        <p className="text-foreground-secondary text-sm leading-relaxed">
          {description}
        </p>
      )}
    </div>
    {action && <div className="pt-1">{action}</div>}
  </div>
);
