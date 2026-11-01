import type {
  AuroraPlugin,
  AuroraPluginAPI,
  StreamingProvider,
  YtdlpSearchResult,
} from '@aurora/plugin-sdk';

const PROVIDER_ID = 'youtube';

const buildQuotedQuery = (artist: string, title: string): string => {
  const safeTitle = title.replace(/"/g, '');
  return `${artist} "${safeTitle}"`;
};

const dedupeById = (results: YtdlpSearchResult[]): YtdlpSearchResult[] => {
  const seen = new Set<string>();
  return results.filter((result) => {
    if (seen.has(result.id)) {
      return false;
    }
    seen.add(result.id);
    return true;
  });
};

const valueOrEmpty = (
  outcome: PromiseSettledResult<YtdlpSearchResult[]>,
): YtdlpSearchResult[] => {
  if (outcome.status === 'fulfilled') {
    return outcome.value;
  }
  return [];
};

const AUTO_GENERATED_CHANNEL_REGEX = /\s-\sTopic$/i;
const AUDIO_TITLE_REGEX =
  /\b(?:official\s+audio|audio\s+oficial|audio\s+only)\b|[([]\s*audio\s*[)\]]/i;
const VIDEO_TITLE_REGEX =
  /\b(?:official\s+(?:music\s+)?video|music\s+video|videoclip|video\s*clip|v[ií]deo\s+oficial|clip\s+oficial|official\s+mv|m\/v|live|en\s+vivo|en\s+directo|concierto|concert|lyrics?|letra|visuali[sz]er|reaction|reacci[oó]n)\b/i;
const AUTO_GENERATED_BONUS = 3;
const AUDIO_TITLE_BONUS = 2;
const VIDEO_TITLE_PENALTY = 3;

const audioPreferenceScore = (result: YtdlpSearchResult): number => {
  let score = 0;
  if (result.channel && AUTO_GENERATED_CHANNEL_REGEX.test(result.channel)) {
    score += AUTO_GENERATED_BONUS;
  }
  if (AUDIO_TITLE_REGEX.test(result.title)) {
    score += AUDIO_TITLE_BONUS;
  }
  if (VIDEO_TITLE_REGEX.test(result.title)) {
    score -= VIDEO_TITLE_PENALTY;
  }
  return score;
};

export const sortAudioFirst = (
  results: YtdlpSearchResult[],
): YtdlpSearchResult[] =>
  results
    .map((result, index) => ({
      result,
      index,
      score: audioPreferenceScore(result),
    }))
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .map((entry) => entry.result);

const createProvider = (api: AuroraPluginAPI): StreamingProvider => ({
  id: PROVIDER_ID,
  kind: 'streaming',
  name: 'YouTube',

  searchForTrack: async (artist, title) => {
    const [quotedOutcome, plainOutcome] = await Promise.allSettled([
      api.Ytdlp.search(buildQuotedQuery(artist, title)),
      api.Ytdlp.search(`${artist} ${title}`),
    ]);

    if (
      quotedOutcome.status === 'rejected' &&
      plainOutcome.status === 'rejected'
    ) {
      throw quotedOutcome.reason;
    }

    const results = sortAudioFirst(
      dedupeById([
        ...valueOrEmpty(quotedOutcome),
        ...valueOrEmpty(plainOutcome),
      ]),
    );

    return results.map((result) => ({
      id: result.id,
      title: result.title,
      durationMs: result.duration ? result.duration * 1000 : undefined,
      thumbnail: result.thumbnail ?? undefined,
      failed: false,
      source: { provider: PROVIDER_ID, id: result.id },
    }));
  },

  searchForTrackV2: async (track) => {
    if (
      (track.source?.provider === PROVIDER_ID ||
        track.source?.provider === 'youtube' ||
        track.source?.provider === 'youtube-music') &&
      track.source?.id &&
      !track.source.id.startsWith('http') &&
      track.source.id.length > 5
    ) {
      return [
        {
          id: track.source.id,
          title: track.title,
          durationMs: track.durationMs,
          failed: false,
          source: { provider: PROVIDER_ID, id: track.source.id },
        },
      ];
    }
    const [quotedOutcome, plainOutcome] = await Promise.allSettled([
      api.Ytdlp.search(
        buildQuotedQuery(
          track.artists[0]?.name ?? 'Unknown Artist',
          track.title,
        ),
      ),
      api.Ytdlp.search(
        `${track.artists[0]?.name ?? 'Unknown Artist'} ${track.title}`,
      ),
    ]);

    if (
      quotedOutcome.status === 'rejected' &&
      plainOutcome.status === 'rejected'
    ) {
      throw quotedOutcome.reason;
    }

    const results = sortAudioFirst(
      dedupeById([
        ...valueOrEmpty(quotedOutcome),
        ...valueOrEmpty(plainOutcome),
      ]),
    );

    return results.map((result) => ({
      id: result.id,
      title: result.title,
      durationMs: result.duration ? result.duration * 1000 : undefined,
      thumbnail: result.thumbnail ?? undefined,
      failed: false,
      source: { provider: PROVIDER_ID, id: result.id },
    }));
  },

  getStreamUrl: async (candidateId) => {
    const info = await api.Ytdlp.getStream(candidateId);

    const isHls =
      info.stream_url.includes('.m3u8') ||
      info.stream_url.includes('manifest.googlevideo.com');

    return {
      url: info.stream_url,
      protocol: isHls ? 'hls' : 'https',
      durationMs: info.duration ? info.duration * 1000 : undefined,
      container: info.container ?? undefined,
      codec: info.codec ?? undefined,
      source: { provider: PROVIDER_ID, id: candidateId },
    };
  },
});

const plugin: AuroraPlugin = {
  onEnable(api: AuroraPluginAPI) {
    api.Providers.register(createProvider(api));
  },

  onDisable(api: AuroraPluginAPI) {
    api.Providers.unregister(PROVIDER_ID);
  },
};

export default plugin;
