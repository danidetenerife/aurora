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
      <span className="text-foreground-secondary w-9 text-right text-xs font-medium tabular-nums">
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
            'bg-background-input relative h-1 w-full overflow-hidden rounded-full transition-[height] duration-150 group-hover:h-1.5',
          )}
        >
          {isLoading && (
            <div className="bg-stripes-diagonal absolute inset-0 opacity-80" />
          )}
          {!isLoading && (
            <div
              className="bg-foreground group-hover:bg-primary h-full rounded-full transition-colors duration-150"
              style={{ width: `${clamped}%` }}
            />
          )}
        </div>
        {!isLoading && (
          <div
            className="bg-foreground pointer-events-none absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 scale-0 rounded-full shadow-sm transition-transform duration-150 group-hover:scale-100"
            style={{ left: `${clamped}%` }}
          />
        )}
      </div>
      <span className="text-foreground-secondary w-10 text-left text-xs font-medium tabular-nums">
        {formatTimeSeconds(-Math.abs(remainingSeconds))}
      </span>
    </div>
  );
};
