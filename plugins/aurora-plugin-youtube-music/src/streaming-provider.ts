import type {
  AuroraPluginAPI,
  Stream,
  StreamCandidate,
  StreamingProvider,
  Track,
} from '@aurora/plugin-sdk';

import { isVideoClipType, YtMusicClient } from './client';
import { mapSongToStreamCandidate } from './mappers';

export const STREAMING_PROVIDER_ID = 'youtube-music-streaming';
const DEFAULT_STREAMING_SEARCH_LIMIT = 10;
const MILLISECONDS_PER_SECOND = 1000;
const YOUTUBE_VIDEO_ID_PATTERN = /^[a-zA-Z0-9_-]{11}$/;
const DIRECT_YOUTUBE_PROVIDERS = new Set([
  STREAMING_PROVIDER_ID,
  'youtube-music',
  'youtube',
  'aurora-plugin-youtube',
  'aurora-plugin-youtube-music',
]);

const getDirectYoutubeId = (track: Track): string | undefined => {
  const sourceId = track.source?.id;
  if (
    track.source?.provider &&
    DIRECT_YOUTUBE_PROVIDERS.has(track.source.provider) &&
    sourceId &&
    YOUTUBE_VIDEO_ID_PATTERN.test(sourceId)
  ) {
    return sourceId;
  }
  return undefined;
};

export const createStreamingProvider = (
  api: AuroraPluginAPI,
  client: YtMusicClient,
): StreamingProvider => ({
  id: STREAMING_PROVIDER_ID,
  kind: 'streaming',
  name: 'YouTube Music',

  searchForTrack: async (
    artist: string,
    title: string,
  ): Promise<StreamCandidate[]> => {
    const searchQuery = `${artist} ${title}`.trim();
    const songs = await client.searchSongs(
      searchQuery,
      DEFAULT_STREAMING_SEARCH_LIMIT,
    );

    return songs.map((song) =>
      mapSongToStreamCandidate(song, STREAMING_PROVIDER_ID),
    );
  },

  searchForTrackV2: async (track: Track): Promise<StreamCandidate[]> => {
    const directId = getDirectYoutubeId(track);
    const artistNames = track.artists.map((artist) => artist.name);

    if (directId) {
      const directCandidate: StreamCandidate = {
        id: directId,
        title: artistNames.length
          ? `${artistNames.join(', ')} - ${track.title}`
          : track.title,
        durationMs: track.durationMs,
        failed: false,
        source: {
          provider: STREAMING_PROVIDER_ID,
          id: directId,
        },
      };

      const videoType = await client.getMusicVideoType(directId);
      if (!isVideoClipType(videoType)) {
        return [directCandidate];
      }

      const songVersion = await client
        .findSongVersion(track.title, artistNames)
        .catch(() => undefined);
      if (songVersion) {
        return [
          mapSongToStreamCandidate(songVersion, STREAMING_PROVIDER_ID),
          directCandidate,
        ];
      }
      return [directCandidate];
    }

    const artistName = track.artists[0]?.name ?? '';
    const searchQuery = artistName
      ? `${artistName} ${track.title}`
      : track.title;
    const songs = await client.searchSongs(
      searchQuery.trim(),
      DEFAULT_STREAMING_SEARCH_LIMIT,
    );

    return songs.map((song) =>
      mapSongToStreamCandidate(song, STREAMING_PROVIDER_ID),
    );
  },

  getStreamUrl: async (candidateId: string): Promise<Stream> => {
    const streamTarget = candidateId.startsWith('http')
      ? candidateId
      : `https://www.youtube.com/watch?v=${candidateId}`;
    const streamInfo = await api.Ytdlp.getStream(streamTarget);

    const isHls =
      streamInfo.stream_url.includes('.m3u8') ||
      streamInfo.stream_url.includes('manifest.googlevideo.com');

    return {
      url: streamInfo.stream_url,
      protocol: isHls ? 'hls' : 'https',
      durationMs: streamInfo.duration
        ? streamInfo.duration * MILLISECONDS_PER_SECOND
        : undefined,
      container: streamInfo.container ?? undefined,
      codec: streamInfo.codec ?? undefined,
      source: {
        provider: STREAMING_PROVIDER_ID,
        id: candidateId,
      },
    };
  },
});
