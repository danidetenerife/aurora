import type {
  DiscoveryOptions,
  DiscoveryProvider,
  Track,
} from '@aurora/plugin-sdk';

import { isVideoClipType, YtMusicClient } from './client';
import { mapSongToTrack } from './mappers';

export const DISCOVERY_PROVIDER_ID = 'youtube-music-discovery';
const DEFAULT_DISCOVERY_LIMIT = 20;
const SEEDABLE_PROVIDERS = new Set([
  'youtube-music',
  'youtube-music-streaming',
  'youtube',
]);

export const createDiscoveryProvider = (
  client: YtMusicClient,
): DiscoveryProvider => ({
  id: DISCOVERY_PROVIDER_ID,
  kind: 'discovery',
  name: 'YouTube Music',

  getRecommendations: async (
    context: Track[],
    options: DiscoveryOptions,
  ): Promise<Track[]> => {
    const limit = options.limit ?? DEFAULT_DISCOVERY_LIMIT;

    if (context.length === 0) {
      const topSongs = await client.searchSongs('Top Global Hits', limit);
      return topSongs.map((song) => mapSongToTrack(song, 'youtube-music'));
    }

    const lastTrack = context[context.length - 1];
    const artistNames = lastTrack.artists.map((artist) => artist.name);
    let videoId: string | undefined;

    if (
      lastTrack.source &&
      SEEDABLE_PROVIDERS.has(lastTrack.source.provider) &&
      lastTrack.source.id &&
      !lastTrack.source.id.startsWith('http')
    ) {
      videoId = lastTrack.source.id;
      const videoType = await client.getMusicVideoType(videoId);
      if (isVideoClipType(videoType)) {
        const songVersion = await client
          .findSongVersion(lastTrack.title, artistNames)
          .catch(() => undefined);
        videoId = songVersion?.id;
      }
    }

    if (!videoId) {
      const artistName = artistNames[0] ?? '';
      const searchQuery = `${artistName} ${lastTrack.title}`.trim();
      const songs = await client.searchSongs(searchQuery, 1);
      videoId = songs[0]?.id;
    }

    if (!videoId) {
      return [];
    }

    const recommendedSongs = await client.getRecommendations(videoId, limit);
    return recommendedSongs.map((song) =>
      mapSongToTrack(song, 'youtube-music'),
    );
  },
});
