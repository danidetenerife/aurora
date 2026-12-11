import { ComponentProps, FC, ReactNode } from 'react';

import { cn } from '../../utils';

type StatChipProps = ComponentProps<'div'> & {
  value: ReactNode;
  label: string;
  icon?: ReactNode;
};

export const StatChip: FC<StatChipProps> = ({
  value,
  label,
  icon,
  className,
  ...props
}) => (
  <div
    className={cn(
      'bg-card/85 text-foreground rounded-2xl border border-white/[0.07] px-4 py-3 shadow-[0_10px_26px_-14px_rgba(0,0,0,0.55)]',
      icon
        ? 'grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-0.5'
        : 'flex flex-col gap-0.5',
      className,
    )}
    {...props}
  >
    {icon && (
      <span className="bg-primary/12 text-primary row-span-2 flex size-9 shrink-0 items-center justify-center rounded-xl">
        {icon}
      </span>
    )}
    <span className="font-heading text-foreground text-xl leading-tight font-semibold tabular-nums">
      {value}
    </span>
    <span className="text-foreground-secondary text-xs font-medium">
      {label}
    </span>
  </div>
);
