import { FC } from 'react';

import { cn } from '../../utils';
import type { HistoryDayGroupProps } from './types';

export const HistoryDayGroup: FC<HistoryDayGroupProps> = ({
  marker,
  children,
  classes,
  className,
  ...props
}) => (
  <section
    data-testid="history-day-group"
    className={cn(
      'flex w-full flex-col items-start justify-start',
      classes?.root,
      className,
    )}
    {...props}
  >
    <h2
      data-testid="history-day-marker"
      className={cn(
        'font-heading text-foreground mb-3 flex w-full flex-0 flex-row text-left text-xl font-semibold tracking-tight',
        classes?.marker,
      )}
    >
      {marker}
    </h2>
    <div
      className={cn(
        'bg-card/75 w-full overflow-hidden rounded-2xl border border-white/[0.07]',
        classes?.rows,
      )}
    >
      {children}
    </div>
  </section>
);
