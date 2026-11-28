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

    const selectedSeeds: Track[] = [];
    const seenArtists = new Set<string>();
    for (
      let index = context.length - 1;
      index >= 0 && selectedSeeds.length < 3;
      index--
    ) {
      const candidateTrack = context[index];
      const artistKey = (candidateTrack?.artists?.[0]?.name ?? '')
        .trim()
        .toLowerCase();
      if (
        !artistKey ||
        !seenArtists.has(artistKey) ||
        selectedSeeds.length === 0
      ) {
        if (artistKey) {
          seenArtists.add(artistKey);
        }
        selectedSeeds.push(candidateTrack);
      }
    }

    const resolveSeedVideoId = async (
      seedTrack: Track,
    ): Promise<string | undefined> => {
      const artistNames = seedTrack.artists.map((artist) => artist.name);
      let videoId: string | undefined;

      if (
        seedTrack.source &&
        SEEDABLE_PROVIDERS.has(seedTrack.source.provider) &&
        seedTrack.source.id &&
        !seedTrack.source.id.startsWith('http')
      ) {
        videoId = seedTrack.source.id;
        const videoType = await client.getMusicVideoType(videoId);
        if (isVideoClipType(videoType)) {
          const songVersion = await client
            .findSongVersion(seedTrack.title, artistNames)
            .catch(() => undefined);
          videoId = songVersion?.id;
        }
      }

      if (!videoId) {
        const artistName = artistNames[0] ?? '';
        const searchQuery = `${artistName} ${seedTrack.title}`.trim();
        const songs = await client.searchSongs(searchQuery, 1);
        videoId = songs[0]?.id;
      }

      return videoId;
    };

    const perSeedLimit =
      selectedSeeds.length === 1
        ? limit
        : Math.max(8, Math.ceil(limit / selectedSeeds.length) + 4);
    const seedBatches = await Promise.allSettled(
      selectedSeeds.map(async (seedTrack) => {
        const videoId = await resolveSeedVideoId(seedTrack);
        if (!videoId) {
          return [];
        }
        return client.getRecommendations(videoId, perSeedLimit);
      }),
    );

    const batches = seedBatches
      .filter(
        (
          result,
        ): result is PromiseFulfilledResult<
          Awaited<ReturnType<YtMusicClient['getRecommendations']>>
        > => result.status === 'fulfilled' && result.value.length > 0,
      )
      .map((result) => result.value);

    const interleaved: Track[] = [];
    const seenSongIds = new Set<string>();
    const maxBatchLength = batches.reduce(
      (maxLength, batch) => Math.max(maxLength, batch.length),
      0,
    );

    for (
      let itemIndex = 0;
      itemIndex < maxBatchLength && interleaved.length < limit;
      itemIndex++
    ) {
      for (const batch of batches) {
        const song = batch[itemIndex];
        if (song && !seenSongIds.has(song.id)) {
          seenSongIds.add(song.id);
          interleaved.push(mapSongToTrack(song, 'youtube-music'));
          if (interleaved.length >= limit) {
            break;
          }
        }
      }
    }

    return interleaved;
  },
});
