import {
  Car,
  ChevronDown,
  Heart,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  ThumbsDown,
} from 'lucide-react';
import { FC, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { pickArtwork } from '@aurora/model';
import { RepeatMode } from '@aurora/plugin-sdk';

import { useCoreSetting } from '../../hooks/useCoreSetting';
import { personalizationEngine } from '../../services/personalizationEngine';
import { playbackManager } from '../../services/playback';
import { useCarModeStore } from '../../stores/carModeStore';
import { useFavoritesStore } from '../../stores/favoritesStore';
import { useQueueStore } from '../../stores/queueStore';
import { useSoundStore } from '../../stores/soundStore';

const formatSeconds = (seconds: number): string => {
  if (isNaN(seconds) || seconds < 0) {
    return '0:00';
  }
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

const CarModeOverlayContent: FC = () => {
  const exitCarMode = useCarModeStore((state) => state.exitCarMode);
  const isBluetoothConnected = useCarModeStore(
    (state) => state.isBluetoothConnected,
  );
  const bluetoothDeviceName = useCarModeStore(
    (state) => state.bluetoothDeviceName,
  );

  const currentItem = useQueueStore((state) => state.getCurrentItem());
  const currentTrack = currentItem?.track;

  const { goToNext } = useQueueStore(
    useShallow((state) => ({
      goToNext: state.goToNext,
    })),
  );

  const status = useSoundStore((state) => state.status);
  const seek = useSoundStore((state) => state.seek);
  const duration = useSoundStore((state) => state.duration);
  const seekTo = useSoundStore((state) => state.seekTo);

  const isPlaying = status === 'playing';

  const [shuffleEnabled, setShuffleEnabled] =
    useCoreSetting<boolean>('playback.shuffle');
  const [repeatMode, setRepeatMode] =
    useCoreSetting<RepeatMode>('playback.repeat');

  const { isTrackFavorite, addTrack, removeTrack } = useFavoritesStore(
    useShallow((state) => ({
      isTrackFavorite: state.isTrackFavorite,
      addTrack: state.addTrack,
      removeTrack: state.removeTrack,
    })),
  );

  const isFav = currentTrack ? isTrackFavorite(currentTrack.source) : false;

  const handleToggleFavorite = () => {
    if (!currentTrack) {
      return;
    }
    if (isFav) {
      void removeTrack(currentTrack.source);
    } else {
      void addTrack(currentTrack);
    }
  };

  const handleDislike = () => {
    if (!currentTrack) {
      return;
    }
    const trackId =
      currentTrack.source?.id ||
      `${currentTrack.artists?.[0]?.name}-${currentTrack.title}`;
    void personalizationEngine.blacklistTrack(trackId);
    useQueueStore.getState().dislikeTrack(currentTrack);
  };

  const handleToggleRepeat = () => {
    const modes: Array<RepeatMode> = ['off', 'all', 'one'];
    const currentIndex = modes.indexOf(repeatMode ?? 'off');
    const nextIndex = (currentIndex + 1) % modes.length;
    setRepeatMode(modes[nextIndex]);
  };

  const artwork = useMemo(() => {
    if (!currentTrack?.artwork) {
      return undefined;
    }
    return (
      pickArtwork(currentTrack.artwork, 'cover', 600) ??
      pickArtwork(currentTrack.artwork, 'thumbnail', 600)
    );
  }, [currentTrack]);

  const [seekingValue, setSeekingValue] = useState<number | null>(null);
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const effectiveTime = seekingValue ?? seek;

  return (
    <div
      data-testid="car-mode-overlay"
      className="bg-background text-foreground fixed inset-0 z-[100] flex flex-col justify-between overflow-hidden select-none"
    >
      <div className="aurora-car-header relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-2 px-6 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-2">
        <div className="flex items-center gap-3">
          <div className="bg-background-tertiary flex items-center gap-2 rounded-full px-3.5 py-1.5">
            <Car size={18} className="text-primary" />
            <span className="text-foreground text-xs font-bold">
              Modo Coche
            </span>
            {isBluetoothConnected && (
              <span className="border-border text-primary border-l pl-2 text-xs font-medium">
                {bluetoothDeviceName || 'Bluetooth'}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleToggleRepeat}
            className={`flex size-11 items-center justify-center rounded-full transition-colors active:scale-95 ${
              repeatMode !== 'off'
                ? 'bg-primary text-primary-foreground'
                : 'bg-background-input text-foreground hover:bg-background-hover'
            }`}
            title="Repetir"
            aria-label="Repetir"
          >
            {repeatMode === 'one' ? (
              <Repeat1 size={21} />
            ) : (
              <Repeat size={21} />
            )}
          </button>

          <button
            onClick={exitCarMode}
            className="bg-background-input text-foreground hover:bg-background-hover flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition-colors active:scale-95"
          >
            <ChevronDown size={18} />
            <span>Salir</span>
          </button>
        </div>
      </div>

      <div className="aurora-car-track relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center px-6 py-2">
        <div className="bg-background-secondary relative mb-6 flex aspect-square max-h-[36vh] w-auto items-center justify-center overflow-hidden rounded-2xl sm:max-h-[44vh]">
          {artwork?.url && brokenUrl !== artwork.url ? (
            <img
              src={artwork.url}
              alt={currentTrack?.title ?? 'Artwork'}
              referrerPolicy="no-referrer"
              onError={() => setBrokenUrl(artwork.url)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="bg-background-secondary text-foreground-muted flex h-full w-full items-center justify-center">
              <Music size={80} />
            </div>
          )}
        </div>

        <div className="w-full max-w-lg space-y-1.5 px-4 text-center">
          <h1 className="text-foreground text-2xl font-bold tracking-tight break-words whitespace-normal sm:text-4xl">
            {currentTrack?.title ?? 'Sin reproducción'}
          </h1>
          <p className="text-foreground-secondary text-lg font-medium break-words whitespace-normal sm:text-2xl">
            {currentTrack?.artists?.[0]?.name ?? 'Aurora'}
          </p>
        </div>
      </div>

      <div className="aurora-car-player bg-background-secondary border-border relative z-10 mx-auto flex w-full max-w-2xl shrink-0 flex-col gap-4 border-t px-6 pt-4 pb-[calc(env(safe-area-inset-bottom)+2rem)]">
        <div className="w-full space-y-1.5">
          <div className="relative flex items-center">
            <input
              type="range"
              min={0}
              max={duration || 100}
              value={effectiveTime}
              onChange={(e) => setSeekingValue(Number(e.target.value))}
              onMouseUp={() => {
                if (seekingValue !== null) {
                  seekTo(seekingValue);
                  setSeekingValue(null);
                }
              }}
              onTouchEnd={() => {
                if (seekingValue !== null) {
                  seekTo(seekingValue);
                  setSeekingValue(null);
                }
              }}
              className="bg-background-input accent-primary h-2.5 w-full cursor-pointer appearance-none rounded-full"
            />
          </div>
          <div className="text-foreground-secondary flex justify-between px-0.5 text-sm font-medium tabular-nums">
            <span>{formatSeconds(effectiveTime)}</span>
            <span>{formatSeconds(duration)}</span>
          </div>
        </div>

        <div className="aurora-driving-controls flex flex-col items-center gap-3.5 px-2 sm:px-6">
          <div className="flex w-full items-center justify-center gap-5">
            <button
              onClick={() => {
                setSeekingValue(null);
                playbackManager.previous();
              }}
              className="bg-background-input text-foreground hover:bg-background-hover flex size-16 items-center justify-center rounded-full transition-transform active:scale-90 sm:size-18"
              title="Anterior"
            >
              <SkipBack size={32} />
            </button>

            <button
              onClick={playbackManager.toggle}
              className="bg-foreground text-background flex size-20 items-center justify-center rounded-full font-bold transition-transform hover:opacity-90 active:scale-95 sm:size-24"
              title={isPlaying ? 'Pausa' : 'Reproducir'}
            >
              {isPlaying ? (
                <Pause size={44} className="fill-current" />
              ) : (
                <Play size={44} className="translate-x-0.5 fill-current" />
              )}
            </button>

            <button
              onClick={goToNext}
              className="bg-background-input text-foreground hover:bg-background-hover flex size-16 items-center justify-center rounded-full transition-transform active:scale-90 sm:size-18"
              title="Siguiente"
            >
              <SkipForward size={32} />
            </button>
          </div>

          <div className="flex w-full items-center justify-center gap-5">
            <button
              onClick={handleToggleFavorite}
              className={`flex size-12 items-center justify-center rounded-full transition-colors active:scale-90 ${
                isFav
                  ? 'bg-accent-red/15 text-accent-red'
                  : 'bg-background-input text-foreground-secondary hover:text-foreground'
              }`}
              title="Favorito"
            >
              <Heart size={24} className={isFav ? 'fill-current' : ''} />
            </button>

            <button
              onClick={() => setShuffleEnabled(!shuffleEnabled)}
              className={`flex size-12 items-center justify-center rounded-full transition-colors active:scale-90 ${
                shuffleEnabled
                  ? 'bg-primary/15 text-primary'
                  : 'bg-background-input text-foreground-secondary hover:text-foreground'
              }`}
              title="Aleatorio"
            >
              <Shuffle size={24} />
            </button>

            <button
              onClick={handleDislike}
              className="bg-background-input text-foreground-secondary hover:text-accent-red flex size-12 items-center justify-center rounded-full transition-colors active:scale-90"
              title="No me gusta"
              aria-label="No me gusta esta canción"
              data-testid="car-mode-dislike-button"
            >
              <ThumbsDown size={24} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const CarModeOverlay: FC = () => {
  const isCarMode = useCarModeStore((state) => state.isCarMode);
  if (!isCarMode) {
    return null;
  }
  return <CarModeOverlayContent />;
};
