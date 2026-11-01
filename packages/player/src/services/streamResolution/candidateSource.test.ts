import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Track } from '@aurora/model';

import { streamingHost } from '../streamingHost';
import { candidatesForTrack } from './candidateSource';

vi.mock('../streamingHost', () => ({
  isStreamExpired: vi.fn().mockReturnValue(false),
  streamingHost: {
    resolveCandidatesForTrack: vi.fn(),
  },
}));

describe('candidateSource', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns direct stream candidate for podcast-audio with URL', async () => {
    const track: Track = {
      title: 'Episode 1',
      artists: [{ name: 'Host' }],
      source: {
        provider: 'podcast-audio',
        id: 'ep-123',
        url: 'https://example.com/audio.mp3',
      },
      durationMs: 60000,
    };

    const candidates = await candidatesForTrack(track);

    expect(candidates).toEqual([
      expect.objectContaining({
        id: 'ep-123',
        title: 'Episode 1',
        stream: expect.objectContaining({
          url: 'https://example.com/audio.mp3',
          protocol: 'https',
        }),
      }),
    ]);
    expect(streamingHost.resolveCandidatesForTrack).not.toHaveBeenCalled();
  });

  it('returns direct candidate for youtube podcast episodes without searching', async () => {
    const track: Track = {
      title: 'Rachel Barber: la inquietante obsesión de su NIÑERA',
      artists: [{ name: 'Terrores Nocturnos Podcast' }],
      source: {
        provider: 'youtube-music',
        id: 'wGZuNGVuU-8',
        url: 'https://www.youtube.com/watch?v=wGZuNGVuU-8',
      },
      durationMs: 2700000,
      isPodcast: true,
    };

    const candidates = await candidatesForTrack(track);

    expect(candidates).toEqual([
      expect.objectContaining({
        id: 'wGZuNGVuU-8',
        title: 'Rachel Barber: la inquietante obsesión de su NIÑERA',
        failed: false,
      }),
    ]);
    expect(streamingHost.resolveCandidatesForTrack).not.toHaveBeenCalled();
  });

  it('lets the streaming provider swap a youtube videoclip for its audio-only song', async () => {
    vi.mocked(streamingHost.resolveCandidatesForTrack).mockResolvedValue({
      success: true,
      candidates: [
        {
          id: 'juRFjpB5Ppg',
          title: 'Bad Bunny - Tití Me Preguntó',
          source: { provider: 'youtube-music-streaming', id: 'juRFjpB5Ppg' },
          failed: false,
        },
        {
          id: 'Cr8K88UcO0s',
          title: 'Bad Bunny - Tití Me Preguntó',
          source: { provider: 'youtube-music-streaming', id: 'Cr8K88UcO0s' },
          failed: false,
        },
      ],
    });

    const track: Track = {
      title: 'Tití Me Preguntó',
      artists: [{ name: 'Bad Bunny' }],
      source: { provider: 'youtube-music', id: 'Cr8K88UcO0s' },
    };

    const candidates = await candidatesForTrack(track);

    expect(streamingHost.resolveCandidatesForTrack).toHaveBeenCalledWith(track);
    expect(candidates?.map((candidate) => candidate.id)).toEqual([
      'juRFjpB5Ppg',
      'Cr8K88UcO0s',
    ]);
  });

  it('keeps fresh cached streams for youtube candidates confirmed by the provider', async () => {
    const cachedStream = {
      url: 'https://audio.googlevideo.com/videoplayback?id=song',
      protocol: 'https' as const,
      source: { provider: 'youtube-music-streaming', id: 'juRFjpB5Ppg' },
    };
    vi.mocked(streamingHost.resolveCandidatesForTrack).mockResolvedValue({
      success: true,
      candidates: [
        {
          id: 'juRFjpB5Ppg',
          title: 'Bad Bunny - Tití Me Preguntó',
          source: { provider: 'youtube-music-streaming', id: 'juRFjpB5Ppg' },
          failed: false,
        },
      ],
    });

    const track: Track = {
      title: 'Tití Me Preguntó',
      artists: [{ name: 'Bad Bunny' }],
      source: { provider: 'youtube-music', id: 'juRFjpB5Ppg' },
      streamCandidates: [
        {
          id: 'juRFjpB5Ppg',
          title: 'Bad Bunny - Tití Me Preguntó',
          source: { provider: 'youtube-music-streaming', id: 'juRFjpB5Ppg' },
          failed: false,
          stream: cachedStream,
          lastResolvedAtIso: '2026-11-01T17:00:00.000Z',
        },
      ],
    };

    const candidates = await candidatesForTrack(track);

    expect(candidates?.[0]?.stream).toEqual(cachedStream);
    expect(candidates?.[0]?.lastResolvedAtIso).toBe('2026-11-01T17:00:00.000Z');
  });

  it('falls back to the direct youtube id when the provider cannot resolve candidates', async () => {
    vi.mocked(streamingHost.resolveCandidatesForTrack).mockResolvedValue({
      success: false,
      error: 'offline',
    });

    const track: Track = {
      title: 'Tití Me Preguntó',
      artists: [{ name: 'Bad Bunny' }],
      source: { provider: 'youtube-music', id: 'juRFjpB5Ppg' },
    };

    const candidates = await candidatesForTrack(track);

    expect(candidates).toEqual([
      expect.objectContaining({ id: 'juRFjpB5Ppg', failed: false }),
    ]);
  });

  it('calls streamingHost.resolveCandidatesForTrack for tracks without direct stream or ID', async () => {
    vi.mocked(streamingHost.resolveCandidatesForTrack).mockResolvedValue({
      success: true,
      candidates: [
        {
          id: 'resolved-yt-id',
          title: 'Radiohead - Creep',
          source: { provider: 'youtube', id: 'resolved-yt-id' },
          failed: false,
        },
      ],
    });

    const track: Track = {
      title: 'Creep',
      artists: [{ name: 'Radiohead' }],
      source: {
        provider: 'spotify',
        id: 'spotify-track-id',
      },
      durationMs: 238000,
    };

    const candidates = await candidatesForTrack(track);

    expect(streamingHost.resolveCandidatesForTrack).toHaveBeenCalledWith(track);
    expect(candidates).toHaveLength(1);
    expect(candidates?.[0]?.id).toBe('resolved-yt-id');
  });
});
