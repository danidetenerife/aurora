import { FC } from 'react';

import { cn } from '../../utils';
import { TopListRow } from './TopListRow';
import type { TopListProps } from './types';

export const TopList: FC<TopListProps> = ({
  title,
  entries,
  formatValue,
  className,
  ...props
}) => {
  const maxValue = Math.max(...entries.map((entry) => entry.value));

  return (
    <div
      className={cn(
        'bg-card/80 flex flex-col gap-3 rounded-2xl border border-white/[0.07] p-4',
        className,
      )}
      {...props}
    >
      <h3 className="font-heading text-foreground text-lg font-semibold tracking-tight">
        {title}
      </h3>
      <div>
        {entries.map((entry, index) => (
          <TopListRow
            key={entry.id}
            entry={entry}
            rank={index + 1}
            fillRatio={entry.value / maxValue}
            formatValue={formatValue}
          />
        ))}
      </div>
    </div>
  );
};
