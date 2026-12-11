import { FC } from 'react';

import '../../styles.css';

import { cn } from '../../utils';
import { formatTimeSeconds } from '../../utils/time';
import { useSeekBar } from './useSeekBar';

export type PlayerSeekBarProps = {
  progress: number;
  elapsedSeconds: number;
  remainingSeconds: number;
  isLoading?: boolean;
  onSeek?: (percent: number) => void;
  className?: string;
};

export const PlayerBarSeekBar: FC<PlayerSeekBarProps> = ({
  progress,
  elapsedSeconds,
  remainingSeconds,
  isLoading = false,
  onSeek,
  className = '',
}) => {
  const { clamped, containerRef, handleClick, isInteractive } = useSeekBar({
    progress,
    isLoading,
    onSeek,
  });

  return (
    <div
      className={cn('flex w-full items-center gap-2.5 select-none', className)}
    >
      <span className="text-foreground-secondary w-9 text-right text-[11px] font-medium tabular-nums">
        {formatTimeSeconds(elapsedSeconds)}
      </span>
      <div
        ref={containerRef}
        data-testid="player-seek-bar"
        className={cn('group relative flex h-5 flex-1 items-center', {
          'pointer-events-none cursor-not-allowed': isLoading,
          'cursor-pointer': isInteractive,
        })}
        onClick={handleClick}
        aria-disabled={isLoading}
      >
        <div
          className={cn(
            'relative h-1.5 w-full overflow-hidden rounded-full bg-white/[0.12] transition-[height] duration-150 group-hover:h-2',
          )}
        >
          {isLoading && (
            <div className="bg-stripes-diagonal absolute inset-0 opacity-80" />
          )}
          {!isLoading && (
            <div
              className="bg-primary h-full rounded-full transition-none"
              style={{ width: `${clamped}%` }}
            />
          )}
        </div>
        {!isLoading && (
          <div
            className="pointer-events-none absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 scale-0 rounded-full bg-white shadow-[0_0_10px_rgba(20,216,163,0.65)] transition-transform duration-150 group-hover:scale-100"
            style={{ left: `${clamped}%` }}
          />
        )}
      </div>
      <span className="text-foreground-secondary w-10 text-left text-[11px] font-medium tabular-nums">
        {formatTimeSeconds(-Math.abs(remainingSeconds))}
      </span>
    </div>
  );
};
