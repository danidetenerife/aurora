import type {
  AlbumRef,
  ArtworkSet,
  AuroraPluginAPI,
  DashboardProvider,
  PlaylistRef,
  Track,
} from '@aurora/plugin-sdk';

import { YtMusicClient } from './client';
import {
  mapAlbumToAlbumRef,
  mapPlaylistDetailsToPlaylistRef,
  mapSongToTrack,
} from './mappers';

export const DASHBOARD_PROVIDER_ID = 'youtube-music-dashboard';

const COVER_SIZE = 640;

const createCoverArtwork = (url: string): ArtworkSet => ({
  items: [
    {
      url,
      purpose: 'cover',
      width: COVER_SIZE,
      height: COVER_SIZE,
      source: { provider: 'youtube-music', id: 'cover' },
    },
  ],
});

export const PUBLIC_PLAYLISTS: PlaylistRef[] = [
  {
    id: 'PL4fGSI1pDJn6O1LS0XSdF3RyO0Rq_LDeI',
    name: 'Top canciones',
    artwork: createCoverArtwork(
      'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=640&auto=format&fit=crop&q=80',
    ),
    source: {
      provider: 'youtube-music',
      id: 'PL4fGSI1pDJn6O1LS0XSdF3RyO0Rq_LDeI',
      url: 'https://music.youtube.com/playlist?list=PL4fGSI1pDJn6O1LS0XSdF3RyO0Rq_LDeI',
    },
  },
  {
    id: 'PLFgquLnL59alCl_2TQvOiD5Vgm1hCaGSI',
    name: 'Éxitos globales',
    artwork: createCoverArtwork(
      'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=640&auto=format&fit=crop&q=80',
    ),
    source: {
      provider: 'youtube-music',
      id: 'PLFgquLnL59alCl_2TQvOiD5Vgm1hCaGSI',
      url: 'https://music.youtube.com/playlist?list=PLFgquLnL59alCl_2TQvOiD5Vgm1hCaGSI',
    },
  },
  {
    id: 'PL4fGSI1pDJn5kI81J1PX42TOozGzOM1CX',
    name: 'Novedades musicales',
    artwork: createCoverArtwork(
      'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=640&auto=format&fit=crop&q=80',
    ),
    source: {
      provider: 'youtube-music',
      id: 'PL4fGSI1pDJn5kI81J1PX42TOozGzOM1CX',
      url: 'https://music.youtube.com/playlist?list=PL4fGSI1pDJn5kI81J1PX42TOozGzOM1CX',
    },
  },
];

export const createDashboardProvider = (
  apiOrClient: AuroraPluginAPI | YtMusicClient,
  maybeClient?: YtMusicClient,
): DashboardProvider => {
  const client = maybeClient ?? (apiOrClient as YtMusicClient);
  const api = maybeClient ? (apiOrClient as AuroraPluginAPI) : undefined;

  return {
    id: DASHBOARD_PROVIDER_ID,
    kind: 'dashboard',
    name: 'Música Personalizada',
    metadataProviderId: 'youtube-music',
    capabilities: ['topTracks', 'newReleases', 'editorialPlaylists'],

    fetchTopTracks: async (): Promise<Track[]> => {
      try {
        const [favArtists, favTracks] = await Promise.all([
          api?.Favorites?.getArtists?.().catch(() => []) ?? Promise.resolve([]),
          api?.Favorites?.getTracks?.().catch(() => []) ?? Promise.resolve([]),
        ]);

        const favoriteTrackIds = new Set<string>();
        const favoriteSignatures = new Set<string>();
        for (const favoriteTrack of favTracks) {
          const sourceId = favoriteTrack.ref?.source?.id?.toLowerCase().trim();
          if (sourceId) {
            favoriteTrackIds.add(sourceId);
          }
          const primaryArtist = (favoriteTrack.ref?.artists?.[0]?.name ?? '')
            .toLowerCase()
            .trim();
          const title = (favoriteTrack.ref?.title ?? '').toLowerCase().trim();
          if (title) {
            favoriteSignatures.add(`${primaryArtist}::${title}`);
          }
        }

        const isSavedFavorite = (track: Track): boolean => {
          const trackId = track.source?.id?.toLowerCase().trim();
          if (trackId && favoriteTrackIds.has(trackId)) {
            return true;
          }
          const primaryArtist = (track.artists?.[0]?.name ?? '')
            .toLowerCase()
            .trim();
          const title = (track.title ?? '').toLowerCase().trim();
          return Boolean(
            title && favoriteSignatures.has(`${primaryArtist}::${title}`),
          );
        };

        const artistNames = favArtists
          .map((artistEntry) => artistEntry.ref?.name)
          .filter((name): name is string => Boolean(name));

        const accumulatedSongs: Track[] = [];
        const fallbackSongs: Track[] = [];
        const seenIds = new Set<string>();

        const pushTrack = (track: Track) => {
          const idKey =
            track.source?.id || `${track.artists?.[0]?.name}-${track.title}`;
          if (seenIds.has(idKey)) {
            return;
          }
          seenIds.add(idKey);
          if (isSavedFavorite(track)) {
            fallbackSongs.push(track);
          } else {
            accumulatedSongs.push(track);
          }
        };

        if (typeof client.getExplore === 'function') {
          try {
            const explore = await client.getExplore();
            for (const song of explore.topTracks) {
              pushTrack(mapSongToTrack(song, 'youtube-music'));
            }
          } catch {
            void 0;
          }
        }

        if (
          artistNames.length > 0 &&
          typeof client.searchSongs === 'function'
        ) {
          const rotationIndex = Math.floor(Date.now() / (1000 * 60 * 10));
          const offset = rotationIndex % artistNames.length;
          const rotatedArtists = [
            ...artistNames.slice(offset),
            ...artistNames.slice(0, offset),
          ].slice(0, 3);

          const artistSongResults = await Promise.allSettled(
            rotatedArtists.map((artist) => client.searchSongs(artist, 5)),
          );
          for (const result of artistSongResults) {
            if (result.status !== 'fulfilled') {
              continue;
            }
            for (const song of result.value) {
              pushTrack(mapSongToTrack(song, 'youtube-music'));
            }
          }
        }

        if (accumulatedSongs.length >= 6) {
          return accumulatedSongs.slice(0, 24);
        }

        return [...accumulatedSongs, ...fallbackSongs].slice(0, 24);
      } catch {
        return [];
      }
    },

    fetchNewReleases: async (): Promise<AlbumRef[]> => {
      try {
        const favArtists =
          (await api?.Favorites?.getArtists?.().catch(() => [])) || [];
        const artistNames = favArtists
          .map((artistEntry) => artistEntry.ref?.name)
          .filter((name): name is string => Boolean(name));

        const accumulatedAlbums: AlbumRef[] = [];
        const seenIds = new Set<string>();

        const pushAlbum = (album: AlbumRef) => {
          if (!seenIds.has(album.source.id)) {
            seenIds.add(album.source.id);
            accumulatedAlbums.push(album);
          }
        };

        if (typeof client.getExplore === 'function') {
          try {
            const explore = await client.getExplore();
            for (const album of explore.newReleases) {
              pushAlbum(mapAlbumToAlbumRef(album, 'youtube-music'));
            }
          } catch {
            void 0;
          }
        }

        if (
          artistNames.length > 0 &&
          typeof client.searchAlbums === 'function'
        ) {
          const rotationIndex = Math.floor(Date.now() / (1000 * 60 * 15));
          const offset = rotationIndex % artistNames.length;
          const rotatedArtists = [
            ...artistNames.slice(offset),
            ...artistNames.slice(0, offset),
          ].slice(0, 4);

          const albumResults = await Promise.allSettled(
            rotatedArtists.map((artist) => client.searchAlbums(artist, 2)),
          );
          for (const result of albumResults) {
            if (result.status !== 'fulfilled') {
              continue;
            }
            for (const album of result.value) {
              pushAlbum(mapAlbumToAlbumRef(album, 'youtube-music'));
            }
          }
        }

        return accumulatedAlbums.slice(0, 20);
      } catch {
        return [];
      }
    },

    fetchEditorialPlaylists: async (): Promise<PlaylistRef[]> => {
      try {
        const explore = await client.getExplore();
        const playlists = explore.editorialPlaylists.map((playlist) =>
          mapPlaylistDetailsToPlaylistRef(playlist, 'youtube-music'),
        );
        if (playlists.length > 0) {
          return playlists;
        }
      } catch {
        void 0;
      }

      return PUBLIC_PLAYLISTS;
    },
  };
};
