import { Music2 } from 'lucide-react';
import { FC, ReactNode } from 'react';

import { cn } from '../../utils';

type PlayerBarNowPlayingProps = {
  title: string;
  artist: string;
  coverUrl?: string;
  className?: string;
  action?: ReactNode;
  onTitleClick?: () => void;
  onArtistClick?: () => void;
};

export const PlayerBarNowPlaying: FC<PlayerBarNowPlayingProps> = ({
  title,
  artist,
  coverUrl,
  className = '',
  action,
  onTitleClick,
  onArtistClick,
}) => (
  <div
    className={cn(
      'flex min-w-0 flex-1 items-center gap-3 sm:gap-3.5',
      className,
    )}
  >
    <div className="bg-background-tertiary relative size-11 shrink-0 overflow-hidden rounded-xl shadow-[0_6px_18px_rgba(0,0,0,0.4)] ring-1 ring-white/10 sm:size-13">
      {coverUrl ? (
        <img
          src={coverUrl}
          alt=""
          className="size-full object-cover select-none"
          data-testid="player-now-playing-thumbnail"
        />
      ) : (
        <div
          className="text-foreground-secondary flex size-full items-center justify-center"
          data-testid="player-now-playing-placeholder"
        >
          <Music2 size={18} />
        </div>
      )}
    </div>
    <div className="min-w-0 flex-1">
      <div
        className={cn(
          'text-foreground truncate text-sm leading-tight font-semibold',
          {
            'cursor-pointer hover:underline': onTitleClick,
          },
        )}
        data-testid="now-playing-title"
        onClick={onTitleClick}
      >
        {title}
      </div>
      {artist ? (
        <div
          className={cn(
            'text-foreground-secondary mt-0.5 truncate text-xs leading-tight',
            {
              'hover:text-foreground cursor-pointer hover:underline':
                onArtistClick,
            },
          )}
          data-testid="player-now-playing-artist"
          onClick={onArtistClick}
        >
          {artist}
        </div>
      ) : null}
    </div>
    {action}
  </div>
);
