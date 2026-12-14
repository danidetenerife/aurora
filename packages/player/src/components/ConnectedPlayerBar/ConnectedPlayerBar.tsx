import { Disc, ListMusic, Pause, Play, SkipForward } from 'lucide-react';
import { FC, useState } from 'react';

import { pickArtwork } from '@aurora/model';
import { PlayerBar, Tooltip } from '@aurora/ui';

import { playbackManager } from '../../services/playback';
import { isCapacitorEnvironment } from '../../services/universalStore';
import { useLayoutStore } from '../../stores/layoutStore';
import { useMobilePlayerStore } from '../../stores/mobilePlayerStore';
import { useQueueStore } from '../../stores/queueStore';
import { useSoundStore } from '../../stores/soundStore';

import './mobile-player.css';

import { ConnectedControls } from './ConnectedControls';
import { ConnectedNowPlaying } from './ConnectedNowPlaying';
import { ConnectedSeekBar } from './ConnectedSeekBar';
import { ConnectedVolume } from './ConnectedVolume';

const MobileMiniPlayer: FC = () => {
  const track = useQueueStore(
    (state) => state.items[state.currentIndex]?.track,
  );
  const goToNext = useQueueStore((state) => state.goToNext);
  const status = useSoundStore((state) => state.status);
  const seek = useSoundStore((state) => state.seek);
  const duration = useSoundStore((state) => state.duration);
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);

  if (!track) {
    return null;
  }

  const artwork =
    pickArtwork(track.artwork, 'thumbnail', 96) ??
    pickArtwork(track.artwork, 'cover', 96);
  const title = track.title;
  const artist =
    track.artists?.map((artistItem) => artistItem.name).join(', ') ?? '';
  const progressPercent =
    duration > 0 ? Math.min(100, Math.max(0, (seek / duration) * 100)) : 0;

  return (
    <div
      className="mobile-mini-player bg-background-tertiary mx-2 mb-1.5 flex shrink-0 cursor-pointer flex-col overflow-hidden rounded-xl select-none"
      onClick={() => useMobilePlayerStore.getState().openExpanded()}
      data-testid="mobile-mini-player"
    >
      <div className="flex min-h-14 w-full items-center justify-between gap-3 px-2.5 py-2">
        <div className="bg-background-input size-10 shrink-0 overflow-hidden rounded-lg">
          {artwork?.url && brokenUrl !== artwork.url ? (
            <img
              src={artwork.url}
              alt={title}
              referrerPolicy="no-referrer"
              onError={() => setBrokenUrl(artwork.url)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="bg-background-input text-foreground-secondary flex h-full w-full items-center justify-center">
              <Disc className="size-5" />
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-center">
          <span className="text-foreground truncate text-sm leading-tight font-semibold">
            {title}
          </span>
          <span className="text-foreground-secondary mt-0.5 truncate text-xs leading-tight">
            {artist}
          </span>
        </div>

        <div
          className="flex shrink-0 items-center"
          onClick={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            onClick={playbackManager.toggle}
            className="text-foreground hover:text-primary flex size-11 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-95"
            aria-label={status === 'playing' ? 'Pausar' : 'Reproducir'}
            data-testid="mobile-mini-play-pause"
          >
            {status === 'playing' ? (
              <Pause className="size-5 fill-current" />
            ) : (
              <Play className="ml-0.5 size-5 fill-current" />
            )}
          </button>
          <button
            type="button"
            onClick={goToNext}
            className="text-foreground-secondary hover:text-foreground flex size-11 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-95"
            aria-label="Siguiente"
            data-testid="mobile-mini-next"
          >
            <SkipForward className="size-5" />
          </button>
        </div>
      </div>

      <div className="bg-background-input h-[2px] w-full overflow-hidden">
        <div
          className="bg-primary h-full origin-left transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ transform: `scaleX(${progressPercent / 100})` }}
        />
      </div>
    </div>
  );
};

const DesktopQueueToggleButton: FC = () => {
  const isQueueOpen = useLayoutStore(
    (state) => !state.rightSidebar.isCollapsed,
  );
  const toggleRightSidebar = useLayoutStore(
    (state) => state.toggleRightSidebar,
  );
  const queueCount = useQueueStore((state) => state.items.length);

  return (
    <Tooltip content={isQueueOpen ? 'Ocultar cola' : 'Mostrar cola'} side="top">
      <button
        type="button"
        onClick={toggleRightSidebar}
        aria-label={isQueueOpen ? 'Ocultar cola' : 'Mostrar cola'}
        aria-pressed={isQueueOpen}
        data-testid="player-queue-toggle-button"
        className={`relative hidden h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors duration-150 md:inline-flex ${
          isQueueOpen
            ? 'bg-background-input text-primary'
            : 'text-foreground-secondary hover:bg-background-tertiary hover:text-foreground'
        }`}
      >
        <ListMusic className="size-4" aria-hidden="true" />
        {queueCount > 0 && <span className="tabular-nums">{queueCount}</span>}
      </button>
    </Tooltip>
  );
};

export const ConnectedPlayerBar: FC = () => {
  if (isCapacitorEnvironment()) {
    return <MobileMiniPlayer />;
  }

  return (
    <PlayerBar
      className="aurora-player"
      left={<ConnectedNowPlaying />}
      center={
        <div className="aurora-player-center flex w-full max-w-[540px] flex-col items-center gap-1">
          <ConnectedControls />
          <ConnectedSeekBar />
        </div>
      }
      right={
        <div className="flex items-center gap-2">
          <ConnectedVolume />
          <DesktopQueueToggleButton />
        </div>
      }
    />
  );
};
