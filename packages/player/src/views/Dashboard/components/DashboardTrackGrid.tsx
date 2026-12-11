import { useNavigate } from '@tanstack/react-router';
import {
  Disc3,
  EllipsisVertical,
  Heart,
  ListPlus,
  Play,
  Volume2,
} from 'lucide-react';
import { FC, useState } from 'react';

import { useTranslation } from '@aurora/i18n';
import { pickArtwork, type Track } from '@aurora/model';

import { ConnectedTrackContextMenu } from '../../../components/ConnectedTrackContextMenu';
import { useQueueActions } from '../../../hooks/useQueueActions';
import { useTrackActions } from '../../../hooks/useTrackActions';
import { useProvidersStore } from '../../../stores/providersStore';
import { useQueueStore } from '../../../stores/queueStore';

type DashboardTrackGridProps = {
  tracks: Track[];
  playbackTracks?: Track[];
  freshTrackIds?: Set<string>;
  showFreshTag?: boolean;
  layout?: 'cards' | 'list' | 'chart';
};

const isSameTrack = (first: Track, second: Track | undefined): boolean => {
  if (!second) {
    return false;
  }
  if (
    first.source?.id &&
    second.source?.id &&
    first.source.id === second.source.id
  ) {
    return true;
  }
  return (
    first.title?.trim().toLowerCase() === second.title?.trim().toLowerCase() &&
    first.artists?.[0]?.name?.trim().toLowerCase() ===
      second.artists?.[0]?.name?.trim().toLowerCase()
  );
};

export const DashboardTrackGrid: FC<DashboardTrackGridProps> = ({
  tracks,
  playbackTracks,
  freshTrackIds,
  showFreshTag = false,
  layout = 'cards',
}) => {
  const { t } = useTranslation('dashboard');
  const { t: tTrack } = useTranslation('track');
  const navigate = useNavigate();
  const queueActions = useQueueActions();
  const trackActions = useTrackActions();
  const currentTrack = useQueueStore(
    (state) => state.items[state.currentIndex]?.track,
  );
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const queueSource = playbackTracks ?? tracks;

  const handlePlayTrack = (track: Track) => {
    const startIndex = queueSource.findIndex((item) =>
      isSameTrack(item, track),
    );
    queueActions.playTracks(queueSource, startIndex >= 0 ? startIndex : 0);
  };

  const handleArtistNavigate = (artistName: string) => {
    const activeMetadata =
      useProvidersStore.getState().getActive('metadata') ?? 'youtube-music';
    void navigate({
      to: '/artist/$providerId/$artistId',
      params: {
        providerId: activeMetadata,
        artistId: encodeURIComponent(artistName),
      },
    });
  };

  const triggerContextMenu = (event: React.MouseEvent<HTMLDivElement>) => {
    const trigger = event.currentTarget.querySelector<HTMLElement>(
      '[data-testid="track-context-menu-button"]',
    );
    if (trigger) {
      event.preventDefault();
      event.stopPropagation();
      trigger.dispatchEvent(
        new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          clientX: event.clientX,
          clientY: event.clientY,
        }),
      );
    }
  };

  if (layout === 'cards') {
    return (
      <div className="grid grid-cols-2 gap-4 @[520px]:grid-cols-3 @[740px]:grid-cols-4 @[960px]:grid-cols-5">
        {tracks.map((track, index) => {
          const isCurrent = isSameTrack(track, currentTrack);
          const isFavorite = trackActions.isFavorite(track);
          const artworkUrl =
            pickArtwork(track.artwork, 'cover', 320)?.url ??
            pickArtwork(track.artwork, 'thumbnail', 320)?.url ??
            pickArtwork(track.album?.artwork, 'cover', 320)?.url;
          const primaryArtist = track.artists?.[0]?.name ?? '';
          const allArtists =
            track.artists
              ?.map((artistItem) => artistItem.name)
              .filter(Boolean)
              .join(', ') ?? '';
          const trackKey =
            track.source?.id || `${primaryArtist}-${track.title}-${index}`;
          const isFresh =
            showFreshTag &&
            Boolean(
              freshTrackIds?.has(track.source?.id ?? '') ||
              (!isFavorite && !freshTrackIds),
            );

          return (
            <div
              key={trackKey}
              data-testid="track-row"
              data-active-track={isCurrent ? 'true' : undefined}
              onContextMenu={triggerContextMenu}
              className={`group relative flex flex-col rounded-2xl border p-3 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:shadow-[0_18px_36px_-16px_rgba(0,0,0,0.75)] ${
                isCurrent
                  ? 'border-primary/60 bg-primary/[0.08]'
                  : 'bg-card/85 hover:bg-background-tertiary/90 border-white/[0.06] hover:border-white/[0.14]'
              }`}
            >
              <div className="bg-background-tertiary relative aspect-square w-full overflow-hidden rounded-xl ring-1 ring-white/[0.06]">
                <button
                  type="button"
                  onClick={() => handlePlayTrack(track)}
                  aria-label={`Reproducir ${track.title}`}
                  className="focus-visible:outline-primary block size-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  {artworkUrl && !brokenImages[artworkUrl] ? (
                    <img
                      src={artworkUrl}
                      alt={track.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((previous) => ({
                          ...previous,
                          [artworkUrl]: true,
                        }))
                      }
                      className="size-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05]"
                    />
                  ) : (
                    <div className="text-foreground-secondary flex size-full items-center justify-center bg-gradient-to-br from-[#1b2232] to-[#111520]">
                      <Disc3
                        className="size-10 opacity-50"
                        aria-hidden="true"
                      />
                    </div>
                  )}
                </button>

                {isFresh && !isFavorite && (
                  <span className="text-primary border-primary/25 pointer-events-none absolute top-2 left-2 rounded-full border bg-black/70 px-2 py-0.5 text-[11px] font-semibold backdrop-blur-md">
                    {t('personalizedMix.freshTag', 'Nuevo')}
                  </span>
                )}

                <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 transition-opacity duration-200 group-focus-within:opacity-100 group-hover:opacity-100">
                  <button
                    type="button"
                    aria-label={
                      isFavorite
                        ? tTrack('actions.removeFromFavorites')
                        : tTrack('actions.addToFavorites')
                    }
                    onClick={() => trackActions.toggleFavorite(track)}
                    className={`flex size-8 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-black/70 backdrop-blur-md transition-colors ${
                      isFavorite
                        ? 'text-primary'
                        : 'text-white/85 hover:text-white'
                    }`}
                  >
                    <Heart
                      className="size-3.5"
                      fill={isFavorite ? 'currentColor' : 'none'}
                    />
                  </button>
                  <ConnectedTrackContextMenu track={track}>
                    <button
                      type="button"
                      data-testid="track-context-menu-button"
                      aria-label="Opciones de la canción"
                      className="flex size-8 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-black/70 text-white/85 backdrop-blur-md transition-colors hover:text-white"
                    >
                      <EllipsisVertical className="size-3.5" />
                    </button>
                  </ConnectedTrackContextMenu>
                </div>

                <button
                  type="button"
                  onClick={() => handlePlayTrack(track)}
                  aria-label={`Reproducir ${track.title}`}
                  className={`bg-primary text-primary-foreground absolute right-2.5 bottom-2.5 flex size-10 cursor-pointer items-center justify-center rounded-full shadow-[0_8px_22px_rgba(20,216,163,0.45)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-105 active:scale-95 ${
                    isCurrent
                      ? 'translate-y-0 opacity-100'
                      : 'translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100'
                  }`}
                >
                  {isCurrent ? (
                    <Volume2 className="size-4" aria-hidden="true" />
                  ) : (
                    <Play
                      className="ml-0.5 size-4 fill-current"
                      aria-hidden="true"
                    />
                  )}
                </button>
              </div>

              <div className="mt-3 flex min-w-0 flex-col gap-0.5 px-0.5">
                <button
                  type="button"
                  onClick={() => handlePlayTrack(track)}
                  className={`line-clamp-2 cursor-pointer text-left text-sm leading-snug font-semibold transition-colors hover:underline ${
                    isCurrent ? 'text-primary' : 'text-foreground'
                  }`}
                >
                  {track.title}
                </button>
                {allArtists && (
                  <button
                    type="button"
                    onClick={() =>
                      primaryArtist
                        ? handleArtistNavigate(primaryArtist)
                        : handlePlayTrack(track)
                    }
                    className="text-foreground-secondary hover:text-foreground truncate text-left text-xs leading-5 transition-colors hover:underline"
                    title={allArtists}
                  >
                    {allArtists}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  const isChart = layout === 'chart';

  return (
    <div className="grid grid-cols-1 gap-2.5 @[760px]:grid-cols-2">
      {tracks.map((track, index) => {
        const isCurrent = isSameTrack(track, currentTrack);
        const isFavorite = trackActions.isFavorite(track);
        const artworkUrl =
          pickArtwork(track.artwork, 'thumbnail', 128)?.url ??
          pickArtwork(track.artwork, 'cover', 128)?.url ??
          pickArtwork(track.album?.artwork, 'thumbnail', 128)?.url;
        const primaryArtist = track.artists?.[0]?.name ?? '';
        const allArtists =
          track.artists
            ?.map((artistItem) => artistItem.name)
            .filter(Boolean)
            .join(', ') ?? '';
        const trackKey =
          track.source?.id || `${primaryArtist}-${track.title}-${index}`;
        const isFresh =
          showFreshTag &&
          Boolean(
            freshTrackIds?.has(track.source?.id ?? '') ||
            (!isFavorite && !freshTrackIds),
          );

        return (
          <div
            key={trackKey}
            data-testid="track-row"
            data-active-track={isCurrent ? 'true' : undefined}
            className={`group flex items-center justify-between gap-3 rounded-2xl border px-3 py-2.5 transition-all duration-200 ${
              isCurrent
                ? 'border-primary/60 bg-primary/[0.08]'
                : 'bg-card/80 hover:bg-background-tertiary/90 border-white/[0.06] hover:border-white/[0.13]'
            }`}
            onContextMenu={triggerContextMenu}
          >
            <button
              type="button"
              onClick={() => handlePlayTrack(track)}
              className="focus-visible:outline-primary flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.99]"
            >
              {isChart && (
                <span
                  className={`w-6 shrink-0 text-center text-xs font-semibold tabular-nums ${
                    index < 3 ? 'text-primary' : 'text-foreground-secondary'
                  }`}
                >
                  {String(index + 1).padStart(2, '0')}
                </span>
              )}
              <div className="bg-background-tertiary relative size-12 shrink-0 overflow-hidden rounded-xl ring-1 ring-white/[0.06]">
                {artworkUrl && !brokenImages[artworkUrl] ? (
                  <img
                    src={artworkUrl}
                    alt={track.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setBrokenImages((previous) => ({
                        ...previous,
                        [artworkUrl]: true,
                      }))
                    }
                    className="size-full object-cover"
                  />
                ) : (
                  <div className="text-foreground-secondary flex size-full items-center justify-center">
                    <Disc3 className="size-5" aria-hidden="true" />
                  </div>
                )}
                <div
                  className={`absolute inset-0 flex items-center justify-center bg-black/55 transition-opacity duration-200 ${
                    isCurrent
                      ? 'opacity-100'
                      : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  {isCurrent ? (
                    <Volume2
                      className="text-primary size-5"
                      aria-hidden="true"
                    />
                  ) : (
                    <Play
                      className="size-4 fill-white text-white"
                      aria-hidden="true"
                    />
                  )}
                </div>
              </div>

              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <div className="flex items-center gap-2">
                  <span
                    className={`truncate text-sm leading-5 font-semibold ${
                      isCurrent ? 'text-primary' : 'text-foreground'
                    }`}
                  >
                    {track.title}
                  </span>
                  {isFresh && !isFavorite && (
                    <span className="border-primary/25 bg-primary/10 text-primary shrink-0 rounded-full border px-2 py-0.5 text-[10px] leading-3 font-semibold">
                      {t('personalizedMix.freshTag', 'Nuevo')}
                    </span>
                  )}
                </div>
                {allArtists && (
                  <span className="text-foreground-secondary truncate text-xs leading-4 font-normal">
                    {allArtists}
                  </span>
                )}
              </div>
            </button>

            <div className="flex shrink-0 items-center gap-1">
              {primaryArtist && (
                <button
                  type="button"
                  onClick={() => handleArtistNavigate(primaryArtist)}
                  className="text-foreground-secondary hover:text-foreground focus-visible:outline-primary hidden max-w-28 cursor-pointer truncate rounded-full px-2.5 py-1 text-xs font-medium transition-colors hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-offset-2 sm:inline-flex"
                  title={primaryArtist}
                >
                  {primaryArtist}
                </button>
              )}

              <button
                type="button"
                aria-label={
                  isFavorite
                    ? tTrack('actions.removeFromFavorites')
                    : tTrack('actions.addToFavorites')
                }
                onClick={() => trackActions.toggleFavorite(track)}
                className={`focus-visible:outline-primary flex size-8 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/[0.08] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96] ${
                  isFavorite
                    ? 'text-primary'
                    : 'text-foreground-secondary hover:text-foreground'
                }`}
              >
                <Heart
                  className="size-4"
                  fill={isFavorite ? 'currentColor' : 'none'}
                />
              </button>

              <button
                type="button"
                aria-label={tTrack('actions.addToQueue')}
                onClick={() => trackActions.addToQueue(track)}
                className="text-foreground-secondary hover:text-foreground focus-visible:outline-primary flex size-8 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/[0.08] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
              >
                <ListPlus className="size-4" />
              </button>

              <ConnectedTrackContextMenu track={track}>
                <button
                  type="button"
                  data-testid="track-context-menu-button"
                  aria-label="Opciones de la canción"
                  className="text-foreground-secondary hover:text-foreground focus-visible:outline-primary flex size-8 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/[0.08] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
                >
                  <EllipsisVertical className="size-4" />
                </button>
              </ConnectedTrackContextMenu>
            </div>
          </div>
        );
      })}
    </div>
  );
};
