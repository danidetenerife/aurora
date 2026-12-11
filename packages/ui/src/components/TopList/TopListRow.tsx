import { CassetteTape } from 'lucide-react';
import { FC } from 'react';

import type { TopListEntry } from './types';

type TopListRowProps = {
  entry: TopListEntry;
  rank: number;
  fillRatio: number;
  formatValue: (value: number) => string;
};

export const TopListRow: FC<TopListRowProps> = ({
  entry,
  rank,
  fillRatio,
  formatValue,
}) => (
  <div
    data-testid="top-list-row"
    className="grid grid-cols-[auto_auto_1fr_auto] items-center gap-3 border-b border-white/[0.06] px-2 py-2.5 transition-colors last:border-b-0 hover:bg-white/[0.03]"
  >
    <span className="text-foreground-secondary w-5 shrink-0 text-right text-xs font-semibold tabular-nums">
      {rank}
    </span>
    <div className="bg-background-tertiary flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl ring-1 ring-white/[0.06]">
      {entry.imageUrl ? (
        <img
          src={entry.imageUrl}
          alt={entry.label}
          className="h-full w-full object-cover"
        />
      ) : (
        <CassetteTape
          size={24}
          absoluteStrokeWidth
          className="text-foreground-secondary opacity-40"
        />
      )}
    </div>
    <div className="flex min-w-0 flex-1 flex-col justify-center">
      <div
        data-testid="top-list-label"
        className="text-foreground text-sm leading-snug font-semibold break-words"
      >
        {entry.labelContent ?? entry.label}
      </div>
      {entry.sublabel && (
        <div
          data-testid="top-list-sublabel"
          className="text-foreground-secondary mt-0.5 text-xs leading-snug break-words"
        >
          {entry.sublabelContent ?? entry.sublabel}
        </div>
      )}
    </div>
    <div
      data-testid="top-list-value"
      className="bg-primary/15 text-primary border-primary/25 min-w-fit shrink-0 rounded-full border px-2.5 py-0.5 text-right text-xs font-semibold whitespace-nowrap tabular-nums"
      style={{ width: `${Math.max(fillRatio * 100, 20)}%` }}
    >
      {formatValue(entry.value)}
    </div>
  </div>
);
