import { describe, expect, it, vi } from 'vitest';

import type { AuroraPluginAPI, Track } from '@aurora/plugin-sdk';

import {
  cleanVideoTitle,
  MUSIC_VIDEO_TYPE,
  SONG_VIDEO_TYPE,
  USER_VIDEO_TYPE,
  YtMusicClient,
} from './client';
import { createDiscoveryProvider } from './discovery-provider';
import { mapPlaylistTrackToTrack, mapSongToTrack } from './mappers';
import { createStreamingProvider } from './streaming-provider';
import type {
  InnerTubePlaylistPanelEntry,
  InnerTubePlaylistPanelVideo,
  InnerTubeResponsiveListItem,
  InnerTubeSearchResponse,
  InnerTubeWatchNextResponse,
} from './types';

const ARTIST_PAGE_TYPE = 'MUSIC_PAGE_TYPE_ARTIST';

const watchEndpoint = (videoId: string, videoType: string) => ({
  videoId,
  watchEndpointMusicSupportedConfigs: {
    watchEndpointMusicConfig: { musicVideoType: videoType },
  },
});

const panelVideo = (
  videoId: string,
  title: string,
  artist: string,
  videoType: string,
): InnerTubePlaylistPanelVideo => ({
  videoId,
  title: { runs: [{ text: title }] },
  longBylineText: {
    runs: [
      {
        text: artist,
        navigationEndpoint: {
          browseEndpoint: {
            browseEndpointContextSupportedConfigs: {
              browseEndpointContextMusicConfig: { pageType: ARTIST_PAGE_TYPE },
            },
          },
        },
      },
    ],
  },
  lengthText: { runs: [{ text: '3:30' }] },
  navigationEndpoint: { watchEndpoint: watchEndpoint(videoId, videoType) },
});

const watchNextResponse = (
  contents: InnerTubePlaylistPanelEntry[],
): InnerTubeWatchNextResponse => ({
  contents: {
    singleColumnMusicWatchNextResultsRenderer: {
      tabbedRenderer: {
        watchNextTabbedResultsRenderer: {
          tabs: [
            {
              tabRenderer: {
                content: {
                  musicQueueRenderer: {
                    content: { playlistPanelRenderer: { contents } },
                  },
                },
              },
            },
          ],
        },
      },
    },
  },
});

const songListItem = (
  videoId: string,
  title: string,
  artist: string,
  videoType: string,
): InnerTubeResponsiveListItem => ({
  flexColumns: [
    {
      musicResponsiveListItemFlexColumnRenderer: {
        text: { runs: [{ text: title }] },
      },
    },
    {
      musicResponsiveListItemFlexColumnRenderer: {
        text: {
          runs: [
            {
              text: artist,
              navigationEndpoint: {
                browseEndpoint: {
                  browseEndpointContextSupportedConfigs: {
                    browseEndpointContextMusicConfig: {
                      pageType: ARTIST_PAGE_TYPE,
                    },
                  },
                },
              },
            },
            { text: ' • ' },
            { text: '3:30' },
          ],
        },
      },
    },
  ],
  overlay: {
    musicItemThumbnailOverlayRenderer: {
      content: {
        musicPlayButtonRenderer: {
          playNavigationEndpoint: {
            watchEndpoint: watchEndpoint(videoId, videoType),
          },
        },
      },
    },
  },
});

const searchResponse = (
  items: InnerTubeResponsiveListItem[],
): InnerTubeSearchResponse => ({
  contents: {
    tabbedSearchResultsRenderer: {
      tabs: [
        {
          tabRenderer: {
            content: {
              sectionListRenderer: {
                contents: [
                  {
                    musicShelfRenderer: {
                      contents: items.map((item) => ({
                        musicResponsiveListItemRenderer: item,
                      })),
                    },
                  },
                ],
              },
            },
          },
        },
      ],
    },
  },
});

const fetchReturning = (...responses: unknown[]) => {
  const fetchMock = vi.fn();
  for (const response of responses) {
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => response });
  }
  return fetchMock;
};

const videoclipTrack: Track = {
  title: 'Tití Me Preguntó',
  artists: [{ name: 'Bad Bunny', roles: ['main'] }],
  source: { provider: 'youtube-music', id: 'Cr8K88UcO0s' },
};

describe('Videoclip filtering', () => {
  it('only keeps audio-only songs in the radio, swapping videoclips for their song counterpart', async () => {
    const fetchMock = fetchReturning(
      watchNextResponse([
        {
          playlistPanelVideoRenderer: panelVideo(
            'seedSong001',
            'Seed',
            'Bad Bunny',
            SONG_VIDEO_TYPE,
          ),
        },
        {
          playlistPanelVideoRenderer: panelVideo(
            'dakitiVideo',
            'DÁKITI',
            'Bad Bunny',
            MUSIC_VIDEO_TYPE,
          ),
        },
        {
          playlistPanelVideoWrapperRenderer: {
            primaryRenderer: {
              playlistPanelVideoRenderer: panelVideo(
                'gataVideo01',
                'Gata Only',
                'FloyyMenor',
                MUSIC_VIDEO_TYPE,
              ),
            },
            counterpart: [
              {
                counterpartRenderer: {
                  playlistPanelVideoRenderer: panelVideo(
                    'gataSong001',
                    'Gata Only',
                    'FloyyMenor',
                    SONG_VIDEO_TYPE,
                  ),
                },
              },
            ],
          },
        },
        {
          playlistPanelVideoRenderer: panelVideo(
            'fanUpload01',
            'Callaita',
            'Bad Bunny',
            USER_VIDEO_TYPE,
          ),
        },
        {
          playlistPanelVideoRenderer: panelVideo(
            'monacoSong1',
            'MONACO',
            'Bad Bunny',
            SONG_VIDEO_TYPE,
          ),
        },
      ]),
    );
    const client = new YtMusicClient(fetchMock as unknown as typeof fetch);

    const recommendations = await client.getRecommendations('seedSong001');

    expect(recommendations.map((song) => song.id)).toEqual([
      'gataSong001',
      'monacoSong1',
    ]);
  });

  it('plays the audio-only song when the queued track points at a videoclip', async () => {
    const fetchMock = fetchReturning(
      watchNextResponse([
        {
          playlistPanelVideoRenderer: panelVideo(
            'Cr8K88UcO0s',
            'Tití Me Preguntó',
            'Bad Bunny',
            MUSIC_VIDEO_TYPE,
          ),
        },
      ]),
      searchResponse([
        songListItem(
          'juRFjpB5Ppg',
          'Tití Me Preguntó',
          'Bad Bunny',
          SONG_VIDEO_TYPE,
        ),
      ]),
    );
    const client = new YtMusicClient(fetchMock as unknown as typeof fetch);
    const provider = createStreamingProvider(
      {} as unknown as AuroraPluginAPI,
      client,
    );

    const candidates = await provider.searchForTrackV2?.(videoclipTrack);

    expect(candidates?.map((candidate) => candidate.id)).toEqual([
      'juRFjpB5Ppg',
      'Cr8K88UcO0s',
    ]);
  });

  it('plays the queued id directly when it already is an audio-only song', async () => {
    const fetchMock = fetchReturning(
      watchNextResponse([
        {
          playlistPanelVideoRenderer: panelVideo(
            'juRFjpB5Ppg',
            'Tití Me Preguntó',
            'Bad Bunny',
            SONG_VIDEO_TYPE,
          ),
        },
      ]),
    );
    const client = new YtMusicClient(fetchMock as unknown as typeof fetch);
    const provider = createStreamingProvider(
      {} as unknown as AuroraPluginAPI,
      client,
    );

    const candidates = await provider.searchForTrackV2?.({
      ...videoclipTrack,
      source: { provider: 'youtube-music', id: 'juRFjpB5Ppg' },
    });

    expect(candidates?.map((candidate) => candidate.id)).toEqual([
      'juRFjpB5Ppg',
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('seeds the radio with the song version when the last track was a videoclip', async () => {
    const mockClient = {
      getMusicVideoType: vi.fn().mockResolvedValue(MUSIC_VIDEO_TYPE),
      findSongVersion: vi.fn().mockResolvedValue({
        id: 'juRFjpB5Ppg',
        title: 'Tití Me Preguntó',
        artists: ['Bad Bunny'],
        videoType: SONG_VIDEO_TYPE,
      }),
      getRecommendations: vi.fn().mockResolvedValue([]),
    } as unknown as YtMusicClient;

    await createDiscoveryProvider(mockClient).getRecommendations(
      [videoclipTrack],
      { variety: 1 },
    );

    expect(mockClient.findSongVersion).toHaveBeenCalledWith(
      'Tití Me Preguntó',
      ['Bad Bunny'],
    );
    expect(mockClient.getRecommendations).toHaveBeenCalledWith(
      'juRFjpB5Ppg',
      20,
    );
  });

  it('does not attach videoclip streams to tracks coming from charts and playlists', () => {
    const playlistTrack = mapPlaylistTrackToTrack(
      {
        id: 'tarantino01',
        title: 'Tarantino (Official Music Video)',
        artists: ['LISA'],
        durationMs: 250000,
        videoType: MUSIC_VIDEO_TYPE,
      },
      'youtube-music',
    );
    const songTrack = mapSongToTrack(
      {
        id: 'songOnly001',
        title: 'Dracula',
        artists: ['Tame Impala'],
        durationMs: 200000,
        videoType: SONG_VIDEO_TYPE,
      },
      'youtube-music',
    );

    expect(playlistTrack.title).toBe('Tarantino');
    expect(playlistTrack.streamCandidates).toBeUndefined();
    expect(songTrack.streamCandidates?.[0]?.id).toBe('songOnly001');
  });

  it('strips videoclip decorations from titles but keeps meaningful versions', () => {
    expect(cleanVideoTitle('Housewife (Official Video)')).toBe('Housewife');
    expect(cleanVideoTitle('Song [4K Videoclip Oficial]')).toBe('Song');
    expect(cleanVideoTitle('Song (Remix)')).toBe('Song (Remix)');
    expect(cleanVideoTitle('Song (feat. Artist)')).toBe('Song (feat. Artist)');
  });
});
