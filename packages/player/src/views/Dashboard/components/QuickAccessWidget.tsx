import { useNavigate } from '@tanstack/react-router';
import { ChevronRight, Disc3, ListMusic } from 'lucide-react';
import { FC, useMemo } from 'react';

import { useTranslation } from '@aurora/i18n';
import { pickArtwork } from '@aurora/model';

import { playbackManager } from '../../../services/playback';
import { useFavoritesStore } from '../../../stores/favoritesStore';
import { usePlaylistStore } from '../../../stores/playlistStore';
import { useProvidersStore } from '../../../stores/providersStore';
import { useQueueStore } from '../../../stores/queueStore';

type QuickCard = {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl?: string;
  isPlaylist?: boolean;
  onClick: () => void;
};

export const QuickAccessWidget: FC = () => {
  const { t } = useTranslation('dashboard');
  const navigate = useNavigate();
  const playlistIndex = usePlaylistStore((state) => state.index);
  const favoriteAlbums = useFavoritesStore((state) => state.albums);
  const favoriteArtists = useFavoritesStore((state) => state.artists);
  const currentItem = useQueueStore((state) => state.items[state.currentIndex]);

  const cards: QuickCard[] = useMemo(() => {
    const dynamicCards: QuickCard[] = [];

    if (currentItem?.track) {
      dynamicCards.push({
        id: `resume-${currentItem.id}`,
        title: currentItem.track.title,
        subtitle:
          currentItem.track.artists?.[0]?.name ||
          t('hero.resumeListening', 'Seguir escuchando'),
        imageUrl:
          pickArtwork(currentItem.track.artwork, 'cover', 300)?.url ??
          pickArtwork(currentItem.track.artwork, 'thumbnail', 160)?.url,
        onClick: () => playbackManager.play(),
      });
    }

    for (const playlist of playlistIndex) {
      if (dynamicCards.length >= 6) {
        break;
      }
      dynamicCards.push({
        id: `pl-${playlist.id}`,
        title: playlist.name,
        subtitle: `${playlist.itemCount} canciones`,
        imageUrl:
          playlist.thumbnails?.[0] ??
          pickArtwork(playlist.artwork, 'cover', 300)?.url,
        isPlaylist: true,
        onClick: () => {
          void navigate({
            to: '/playlists/$playlistId',
            params: { playlistId: playlist.id },
          });
        },
      });
    }

    for (const albumEntry of favoriteAlbums) {
      if (dynamicCards.length >= 6) {
        break;
      }
      const album = albumEntry.ref;
      const providerId =
        album.source?.provider ||
        useProvidersStore.getState().getActive('metadata') ||
        'youtube-music';
      dynamicCards.push({
        id: `alb-${album.source.id}`,
        title: album.title,
        subtitle: album.artists?.[0]?.name,
        imageUrl: pickArtwork(album.artwork, 'cover', 300)?.url,
        onClick: () => {
          void navigate({
            to: '/album/$providerId/$albumId',
            params: { providerId, albumId: album.source.id },
          });
        },
      });
    }

    for (const artistEntry of favoriteArtists) {
      if (dynamicCards.length >= 6) {
        break;
      }
      const artist = artistEntry.ref;
      const providerId =
        artist.source?.provider ||
        useProvidersStore.getState().getActive('metadata') ||
        'youtube-music';
      dynamicCards.push({
        id: `art-${artist.source.id || artist.name}`,
        title: artist.name,
        subtitle: 'Artista',
        imageUrl: pickArtwork(artist.artwork, 'cover', 300)?.url,
        onClick: () => {
          void navigate({
            to: '/artist/$providerId/$artistId',
            params: {
              providerId,
              artistId: encodeURIComponent(artist.source?.id || artist.name),
            },
          });
        },
      });
    }

    return dynamicCards;
  }, [
    currentItem,
    playlistIndex,
    favoriteAlbums,
    favoriteArtists,
    navigate,
    t,
  ]);

  if (cards.length === 0) {
    return null;
  }

  return (
    <section className="flex flex-col gap-3">
      <button
        type="button"
        onClick={() => void navigate({ to: '/playlists' })}
        className="focus-visible:outline-primary flex w-full cursor-pointer items-center justify-between rounded-lg px-1 text-left transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-2 active:opacity-80"
      >
        <h2 className="text-foreground text-lg leading-7 font-semibold tracking-tight select-none">
          {t('hero.quickAccess', 'Acceso rápido')}
        </h2>
        <ChevronRight
          className="text-foreground-secondary size-5 select-none"
          aria-hidden="true"
        />
      </button>

      <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-1 select-none">
        {cards.map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={card.onClick}
            className="border-border bg-background-secondary hover:bg-card focus-visible:outline-primary flex w-44 flex-none cursor-pointer snap-start items-center gap-2.5 rounded-xl border p-2 text-left transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98]"
          >
            <div className="bg-background-tertiary size-11 shrink-0 overflow-hidden rounded">
              {card.imageUrl ? (
                <img
                  src={card.imageUrl}
                  alt={card.title}
                  className="size-full object-cover"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="text-foreground-secondary flex size-full items-center justify-center">
                  {card.isPlaylist ? (
                    <ListMusic className="size-4" aria-hidden="true" />
                  ) : (
                    <Disc3 className="size-4" aria-hidden="true" />
                  )}
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-foreground truncate text-xs leading-4 font-semibold">
                {card.title}
              </div>
              {card.subtitle && (
                <div className="text-foreground-secondary mt-0.5 truncate text-xs leading-4 font-normal">
                  {card.subtitle}
                </div>
              )}
            </div>
          </button>
        ))}
      </div>
    </section>
  );
};
