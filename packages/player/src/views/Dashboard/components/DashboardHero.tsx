import { useNavigate } from '@tanstack/react-router';
import {
  Cable,
  Disc3,
  History,
  ListMusic,
  Pause,
  Play,
  Radio,
  RotateCw,
  Search,
} from 'lucide-react';
import { FC, useMemo } from 'react';

import { useTranslation } from '@aurora/i18n';
import { pickArtwork, type Track } from '@aurora/model';

import type { GenreScore } from '../../../services/personalizationEngine';
import { playbackManager } from '../../../services/playback';
import { useFavoritesStore } from '../../../stores/favoritesStore';
import { usePlaylistStore } from '../../../stores/playlistStore';
import { useProvidersStore } from '../../../stores/providersStore';
import { useQueueStore } from '../../../stores/queueStore';
import { useSoundStore } from '../../../stores/soundStore';

type QuickTile = {
  id: string;
  title: string;
  subtitle: string;
  imageUrl?: string;
  kind: 'playlist' | 'album' | 'artist';
  onClick: () => void;
};

export type DesktopFilterTab = {
  id: string;
  label: string;
};

type DashboardHeroProps = {
  discoveryTracks?: Track[];
  topGenres?: GenreScore[];
  excludeFavorites?: boolean;
  canStartDiscovery?: boolean;
  onStartDiscovery?: () => void;
  onRefreshMix?: () => void;
  isRefreshing?: boolean;
  filterTabs?: DesktopFilterTab[];
  selectedTab?: string;
  onSelectTab?: (tabId: string) => void;
};

const getGreetingKey = (): 'morning' | 'afternoon' | 'evening' => {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 13) {
    return 'morning';
  }
  if (hour >= 13 && hour < 20) {
    return 'afternoon';
  }
  return 'evening';
};

const extractArtworkUrl = (track?: Track): string | undefined =>
  track
    ? (pickArtwork(track.artwork, 'cover', 320)?.url ??
      pickArtwork(track.artwork, 'thumbnail', 320)?.url ??
      pickArtwork(track.album?.artwork, 'cover', 320)?.url)
    : undefined;

export const DashboardHero: FC<DashboardHeroProps> = ({
  discoveryTracks = [],
  topGenres = [],
  excludeFavorites = true,
  canStartDiscovery = false,
  onStartDiscovery,
  onRefreshMix,
  isRefreshing = false,
  filterTabs = [],
  selectedTab = 'all',
  onSelectTab,
}) => {
  const { t } = useTranslation('dashboard');
  const navigate = useNavigate();
  const currentItem = useQueueStore((state) => state.items[state.currentIndex]);
  const soundStatus = useSoundStore((state) => state.status);
  const playlistIndex = usePlaylistStore((state) => state.index);
  const favoriteAlbums = useFavoritesStore((state) => state.albums);
  const favoriteArtists = useFavoritesStore((state) => state.artists);

  const greetingKey = getGreetingKey();

  const quickTiles = useMemo<QuickTile[]>(() => {
    const tiles: QuickTile[] = [];

    for (const playlist of playlistIndex) {
      if (tiles.length >= 4) {
        break;
      }
      tiles.push({
        id: `playlist-${playlist.id}`,
        title: playlist.name,
        subtitle: `${playlist.itemCount} canciones`,
        imageUrl:
          playlist.thumbnails?.[0] ??
          pickArtwork(playlist.artwork, 'cover', 200)?.url,
        kind: 'playlist',
        onClick: () => {
          void navigate({
            to: '/playlists/$playlistId',
            params: { playlistId: playlist.id },
          });
        },
      });
    }

    for (const albumEntry of favoriteAlbums) {
      if (tiles.length >= 4) {
        break;
      }
      const album = albumEntry.ref;
      const providerId =
        album.source?.provider ||
        useProvidersStore.getState().getActive('metadata') ||
        'youtube-music';
      tiles.push({
        id: `album-${album.source.id}`,
        title: album.title,
        subtitle: album.artists?.[0]?.name ?? 'Álbum',
        imageUrl: pickArtwork(album.artwork, 'cover', 200)?.url,
        kind: 'album',
        onClick: () => {
          void navigate({
            to: '/album/$providerId/$albumId',
            params: {
              providerId,
              albumId: album.source.id,
            },
          });
        },
      });
    }

    for (const artistEntry of favoriteArtists) {
      if (tiles.length >= 4) {
        break;
      }
      const artist = artistEntry.ref;
      const providerId =
        artist.source?.provider ||
        useProvidersStore.getState().getActive('metadata') ||
        'youtube-music';
      tiles.push({
        id: `artist-${artist.source.id || artist.name}`,
        title: artist.name,
        subtitle: 'Artista',
        imageUrl: pickArtwork(artist.artwork, 'cover', 200)?.url,
        kind: 'artist',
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

    return tiles;
  }, [playlistIndex, favoriteAlbums, favoriteArtists, navigate]);

  const collageArtwork = useMemo(() => {
    const urls: string[] = [];
    const seen = new Set<string>();
    const addUrl = (url?: string) => {
      if (url && !seen.has(url) && urls.length < 3) {
        seen.add(url);
        urls.push(url);
      }
    };

    for (const track of discoveryTracks) {
      addUrl(extractArtworkUrl(track));
    }
    if (urls.length < 3) {
      addUrl(extractArtworkUrl(currentItem?.track));
    }
    for (const tile of quickTiles) {
      addUrl(tile.imageUrl);
    }

    return urls;
  }, [discoveryTracks, currentItem, quickTiles]);

  const featuredArtistsLine = useMemo(() => {
    const names = Array.from(
      new Set(
        discoveryTracks
          .map((track) => track.artists?.[0]?.name)
          .filter((name): name is string => Boolean(name)),
      ),
    ).slice(0, 3);
    if (names.length > 0) {
      return `Con ${names.join(', ')} y descubrimientos nuevos`;
    }
    if (topGenres.length > 0) {
      return `Afinado a ${topGenres
        .slice(0, 3)
        .map((genre) => genre.genre)
        .join(' · ')}`;
    }
    return t(
      'hero.subtitle',
      'Descubre música nueva afinada a tu oído sin repetir siempre tus favoritas.',
    );
  }, [discoveryTracks, topGenres, t]);

  const currentTrackArtwork = extractArtworkUrl(currentItem?.track);

  return (
    <section
      data-testid="dashboard-hero"
      className="aurora-reveal flex flex-col gap-5"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="aurora-hero-heading text-3xl leading-9 font-bold tracking-tight sm:text-4xl sm:leading-10">
            {t(`greeting.${greetingKey}`, 'Buenas tardes')}
          </h1>
          <p className="text-foreground-secondary text-sm leading-5">
            {topGenres.length > 0
              ? `Tu radar de hoy · ${topGenres
                  .slice(0, 3)
                  .map((genre) => genre.genre)
                  .join(' · ')}`
              : 'Tu cabina de descubrimiento musical'}
          </p>
        </div>

        {filterTabs.length > 1 && onSelectTab && (
          <div
            role="tablist"
            aria-label="Secciones de inicio"
            className="no-scrollbar flex max-w-full flex-nowrap items-center gap-2 overflow-x-auto py-0.5"
          >
            {filterTabs.map((tab) => {
              const isActive = selectedTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onSelectTab(tab.id)}
                  className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors duration-150 ${
                    isActive
                      ? 'bg-foreground text-background'
                      : 'bg-background-input text-foreground hover:bg-border-input'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 @[880px]:grid-cols-12">
        <div className="aurora-hero-stage bg-background-tertiary relative flex min-h-[212px] flex-col justify-between overflow-hidden rounded-2xl p-6 sm:p-7 @[880px]:col-span-7">
          <div className="relative z-10 flex h-full flex-col justify-between gap-6 @[540px]:flex-row @[540px]:items-center">
            <div className="flex min-w-0 flex-1 flex-col gap-3.5">
              <div className="bg-background-input text-foreground inline-flex w-fit max-w-full items-center gap-2 rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap">
                <Radio
                  className="text-primary size-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">
                  {excludeFavorites ? 'Mix · Sin favoritas' : 'Mix adaptativo'}
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <h2 className="font-heading text-foreground text-2xl leading-tight font-bold tracking-tight @[540px]:text-3xl">
                  Tu mezcla fresca de hoy
                </h2>
                <p className="text-foreground-secondary max-w-[440px] text-sm leading-relaxed">
                  {featuredArtistsLine}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {canStartDiscovery && onStartDiscovery ? (
                  <button
                    type="button"
                    data-testid="hero-start-discovery-button"
                    onClick={onStartDiscovery}
                    className="bg-primary text-primary-foreground focus-visible:outline-primary inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold whitespace-nowrap transition-[transform,filter] duration-150 hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.97]"
                  >
                    <Play
                      className="size-4 shrink-0 fill-current"
                      aria-hidden="true"
                    />
                    <span>
                      {t('hero.playDiscovery', 'Iniciar descubrimiento')}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      void navigate({ to: '/search', search: { q: '' } })
                    }
                    className="bg-primary text-primary-foreground focus-visible:outline-primary inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold whitespace-nowrap transition-[transform,filter] duration-150 hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.97]"
                  >
                    <Search className="size-4 shrink-0" aria-hidden="true" />
                    <span>Explorar catálogo</span>
                  </button>
                )}

                {onRefreshMix && (
                  <button
                    type="button"
                    disabled={isRefreshing}
                    onClick={onRefreshMix}
                    className="bg-background-input text-foreground hover:bg-border-input focus-visible:outline-primary inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <RotateCw
                      className={`size-4 shrink-0 ${isRefreshing ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{t('refreshShort', 'Actualizar')}</span>
                  </button>
                )}
              </div>
            </div>

            <div
              aria-hidden="true"
              className="relative hidden h-36 w-40 shrink-0 items-center justify-center @[540px]:flex"
            >
              {collageArtwork.length > 0 ? (
                <>
                  {collageArtwork[2] && (
                    <div className="bg-background-input absolute right-0 size-26 translate-y-2 rotate-6 overflow-hidden rounded-xl shadow-md">
                      <img
                        src={collageArtwork[2]}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="size-full object-cover"
                      />
                    </div>
                  )}
                  {collageArtwork[1] && (
                    <div className="bg-background-input absolute left-0 size-26 translate-y-2 -rotate-6 overflow-hidden rounded-xl shadow-md">
                      <img
                        src={collageArtwork[1]}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="size-full object-cover"
                      />
                    </div>
                  )}
                  <div className="bg-background-input relative z-10 size-32 overflow-hidden rounded-xl shadow-lg">
                    <img
                      src={collageArtwork[0]}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="size-full object-cover"
                    />
                  </div>
                </>
              ) : (
                <div className="bg-background-input flex size-32 items-center justify-center rounded-xl">
                  <Disc3 className="text-foreground-secondary size-12 opacity-60" />
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 @[880px]:col-span-5">
          {currentItem?.track && (
            <button
              type="button"
              onClick={() => playbackManager.toggle()}
              className="group bg-background-tertiary hover:bg-background-input focus-visible:outline-primary relative flex cursor-pointer items-center justify-between gap-3 overflow-hidden rounded-xl p-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.99]"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="bg-background-input relative size-14 shrink-0 overflow-hidden rounded-lg">
                  {currentTrackArtwork ? (
                    <img
                      src={currentTrackArtwork}
                      alt={currentItem.track.title}
                      referrerPolicy="no-referrer"
                      className="size-full object-cover"
                    />
                  ) : (
                    <div className="text-foreground-secondary flex size-full items-center justify-center">
                      <Disc3 className="size-6" aria-hidden="true" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-primary text-xs font-semibold">
                    {soundStatus === 'playing'
                      ? 'Sonando ahora'
                      : t('hero.resumeListening', 'Seguir escuchando')}
                  </div>
                  <div className="text-foreground mt-0.5 truncate text-sm font-semibold">
                    {currentItem.track.title}
                  </div>
                  <div className="text-foreground-secondary truncate text-xs">
                    {currentItem.track.artists?.[0]?.name ?? ''}
                  </div>
                </div>
              </div>
              <div className="bg-primary text-primary-foreground flex size-10 shrink-0 items-center justify-center rounded-full shadow-sm transition-transform duration-150 group-hover:scale-105">
                {soundStatus === 'playing' ? (
                  <Pause className="size-4 fill-current" aria-hidden="true" />
                ) : (
                  <Play
                    className="ml-0.5 size-4 fill-current"
                    aria-hidden="true"
                  />
                )}
              </div>
            </button>
          )}

          {quickTiles.length > 0 ? (
            <div className="grid flex-1 grid-cols-1 gap-2.5 @[480px]:grid-cols-2">
              {quickTiles.map((tile) => (
                <button
                  key={tile.id}
                  type="button"
                  onClick={tile.onClick}
                  className="group bg-background-tertiary hover:bg-background-input focus-visible:outline-primary flex cursor-pointer items-center justify-between gap-2.5 rounded-xl p-2 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98]"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div
                      className={`bg-background-input size-12 shrink-0 overflow-hidden ${
                        tile.kind === 'artist' ? 'rounded-full' : 'rounded-lg'
                      }`}
                    >
                      {tile.imageUrl ? (
                        <img
                          src={tile.imageUrl}
                          alt={tile.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="size-full object-cover"
                        />
                      ) : (
                        <div className="text-foreground-secondary flex size-full items-center justify-center">
                          {tile.kind === 'playlist' ? (
                            <ListMusic className="size-5" aria-hidden="true" />
                          ) : (
                            <Disc3 className="size-5" aria-hidden="true" />
                          )}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-foreground truncate text-sm leading-5 font-semibold">
                        {tile.title}
                      </div>
                      <div className="text-foreground-secondary truncate text-xs leading-4">
                        {tile.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="bg-primary text-primary-foreground mr-0.5 flex size-8 shrink-0 items-center justify-center rounded-full opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100">
                    <Play
                      className="ml-0.5 size-3.5 fill-current"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="grid flex-1 grid-cols-2 gap-2.5 @[620px]:grid-cols-4 @[880px]:grid-cols-2">
              <button
                type="button"
                onClick={() =>
                  void navigate({ to: '/search', search: { q: '' } })
                }
                className="group bg-background-tertiary hover:bg-background-input flex cursor-pointer flex-col justify-between gap-3 rounded-xl p-4 text-left transition-colors duration-150"
              >
                <div className="bg-background-input text-primary flex size-10 items-center justify-center rounded-lg">
                  <Search className="size-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-foreground text-sm font-semibold">
                    Buscar música
                  </div>
                  <div className="text-foreground-secondary mt-0.5 text-xs">
                    Artistas, discos y canciones
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => void navigate({ to: '/history' })}
                className="group bg-background-tertiary hover:bg-background-input flex cursor-pointer flex-col justify-between gap-3 rounded-xl p-4 text-left transition-colors duration-150"
              >
                <div className="bg-background-input text-accent-blue flex size-10 items-center justify-center rounded-lg">
                  <History className="size-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-foreground text-sm font-semibold">
                    Tu historial
                  </div>
                  <div className="text-foreground-secondary mt-0.5 text-xs">
                    Actividad y estadísticas
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => void navigate({ to: '/playlists' })}
                className="group bg-background-tertiary hover:bg-background-input flex cursor-pointer flex-col justify-between gap-3 rounded-xl p-4 text-left transition-colors duration-150"
              >
                <div className="bg-background-input text-accent-orange flex size-10 items-center justify-center rounded-lg">
                  <ListMusic className="size-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-foreground text-sm font-semibold">
                    Listas
                  </div>
                  <div className="text-foreground-secondary mt-0.5 text-xs">
                    Colecciones y playlists
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => void navigate({ to: '/sources' })}
                className="group bg-background-tertiary hover:bg-background-input flex cursor-pointer flex-col justify-between gap-3 rounded-xl p-4 text-left transition-colors duration-150"
              >
                <div className="bg-background-input text-accent-cyan flex size-10 items-center justify-center rounded-lg">
                  <Cable className="size-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-foreground text-sm font-semibold">
                    Fuentes activas
                  </div>
                  <div className="text-foreground-secondary mt-0.5 text-xs">
                    YouTube Music y metadatos
                  </div>
                </div>
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
