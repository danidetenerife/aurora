import { Music, VideoOff } from 'lucide-react';
import type { FC } from 'react';

import { pickArtwork, type Track } from '@aurora/model';

type TvCoverArtViewProps = {
  track?: Track;
};

export const TvCoverArtView: FC<TvCoverArtViewProps> = ({ track }) => {
  const artwork = track
    ? pickArtwork(track.artwork ?? track.album?.artwork, 'thumbnail', 600)
    : null;
  const coverUrl = artwork?.url;
  const artistNames =
    track?.artists?.map((artist) => artist.name).join(', ') || '';

  return (
    <div
      data-testid="tv-cover-art-view"
      className="bg-background-secondary border-border relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border p-6"
      style={{
        width: '100%',
        maxWidth: '860px',
        aspectRatio: '16/9',
        margin: '0 auto',
      }}
    >
      <div className="relative z-10 flex flex-col items-center gap-4 text-center">
        <div className="bg-background-tertiary relative flex aspect-square w-48 items-center justify-center overflow-hidden rounded-xl sm:w-56">
          {coverUrl ? (
            <img
              src={coverUrl}
              alt={track?.title || ''}
              className="h-full w-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <Music className="text-foreground-muted h-16 w-16" />
          )}
        </div>

        <div className="flex max-w-md flex-col items-center gap-1">
          <h2 className="text-foreground line-clamp-1 text-xl font-bold sm:text-2xl">
            {track?.title || 'Sin reproducción'}
          </h2>
          <p className="text-foreground-secondary line-clamp-1 text-sm font-medium sm:text-base">
            {artistNames}
          </p>
        </div>

        <div className="bg-background-input text-foreground-secondary flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold">
          <VideoOff className="text-primary h-3.5 w-3.5" />
          <span>Sin videoclip disponible · Mostrando carátula</span>
        </div>
      </div>
    </div>
  );
};
