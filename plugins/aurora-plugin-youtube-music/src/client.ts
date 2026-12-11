import type {
  InnerTubeBrowseResponse,
  InnerTubePlaylistPanelEntry,
  InnerTubePlaylistPanelVideo,
  InnerTubeResponsiveListItem,
  InnerTubeSearchResponse,
  InnerTubeWatchEndpoint,
  InnerTubeWatchNextResponse,
  YtMusicAlbum,
  YtMusicAlbumDetails,
  YtMusicAlbumTrack,
  YtMusicArtist,
  YtMusicArtistDetails,
  YtMusicExploreResult,
  YtMusicPlaylistDetails,
  YtMusicPlaylistTrack,
  YtMusicSong,
} from './types';

const YTM_BASE_URL = 'https://music.youtube.com/youtubei/v1';
const CLIENT_NAME = 'WEB_REMIX';
const CLIENT_VERSION = '1.20240101.01.00';
const DEFAULT_LOCALE = 'en';
const DEFAULT_COUNTRY = 'US';

const SONG_SEARCH_PARAMS = 'EgWKAQIIAWoMEA4QChADEAQQCRAF';
const ALBUM_SEARCH_PARAMS = 'EgWKAQIYAWoMEA4QChADEAQQCRAF';
const ARTIST_SEARCH_PARAMS = 'EgWKAQIgAWoMEA4QChADEAQQCRAF';
const FEATURED_PLAYLIST_SEARCH_PARAMS =
  'EgeKAQQoADgBahIQCRAKEA4QBBADEAUQFRAQEBE=';

const MILLISECONDS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;
const DECIMAL_RADIX = 10;
const FIRST_INDEX = 0;
const SECOND_INDEX = 1;
const THIRD_INDEX = 2;
const MIN_SONG_DURATION_MS = 45_000;
const MAX_SONG_DURATION_MS = 600_000;
const SONG_VERSION_SEARCH_LIMIT = 8;
const MIN_LOOSE_TITLE_MATCH_LENGTH = 4;

export const SONG_VIDEO_TYPE = 'MUSIC_VIDEO_TYPE_ATV';
export const OFFICIAL_AUDIO_VIDEO_TYPE =
  'MUSIC_VIDEO_TYPE_OFFICIAL_SOURCE_MUSIC';
export const MUSIC_VIDEO_TYPE = 'MUSIC_VIDEO_TYPE_OMV';
export const USER_VIDEO_TYPE = 'MUSIC_VIDEO_TYPE_UGC';

const AUDIO_ONLY_VIDEO_TYPES = new Set([
  SONG_VIDEO_TYPE,
  OFFICIAL_AUDIO_VIDEO_TYPE,
]);

const VIDEO_CLIP_TYPES = new Set([MUSIC_VIDEO_TYPE, USER_VIDEO_TYPE]);

export const isAudioOnlyVideoType = (videoType?: string): boolean =>
  videoType !== undefined && AUDIO_ONLY_VIDEO_TYPES.has(videoType);

export const isVideoClipType = (videoType?: string): boolean =>
  videoType !== undefined && VIDEO_CLIP_TYPES.has(videoType);

const VIDEO_TITLE_DECORATION_REGEX =
  /\s*[([][^)\]]*\b(?:video|videoclip|v[ií]deo\s+oficial|clip|visuali[sz]er|lyrics?|letra|mv|m\/v|hd|hq|4k|official|oficial|performance)\b[^)\]]*[)\]]/gi;

const VIDEO_TITLE_SUFFIX_REGEX =
  /\s*[-|]\s*(?:official\s*(?:music\s*)?(?:video|audio|lyric\s*video|visualizer)|v[ií]deo\s*oficial|videoclip(?:\s*oficial)?|lyric\s*video|visualizer|performance\s*video)\b.*$/gi;

export const cleanVideoTitle = (title: string): string => {
  const cleaned = title
    .replace(VIDEO_TITLE_DECORATION_REGEX, '')
    .replace(VIDEO_TITLE_SUFFIX_REGEX, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || title;
};

const EDITORIAL_PLAYLIST_MAP: Array<{ pattern: RegExp; browseId: string }> = [
  {
    pattern:
      /\b(?:billboard|today'?s\s+top\s+hits|top\s+50\s+global|top\s+global\s+hits|trending\s+music)\b/i,
    browseId: 'VLRDCLAK5uy_kmPRjHDECIcuVwnKsx2Ng7fyNgFKWNJFs',
  },
  {
    pattern: /\b(?:pop\s+hits|top\s+pop\s+hits)\b/i,
    browseId: 'VLRDCLAK5uy_nmS3YoxSwVVQk9lEQJ0UX4ZCjXsW_psU8',
  },
  {
    pattern: /\b(?:reggaeton\s+hits|latino\s+urbano)\b/i,
    browseId: 'VLRDCLAK5uy_kV0Nh-OIcnh8LppyiFE4lhhWZEvaPQEOY',
  },
  {
    pattern: /\b(?:viva\s+latino)\b/i,
    browseId: 'VLRDCLAK5uy_m-H5tH6XKlmMxXlwyUSgwCdGC1dCpaQsk',
  },
  {
    pattern: /\b(?:classic\s+rock\s+hits|rock\s+classics)\b/i,
    browseId: 'VLRDCLAK5uy_l0NNK9-Z-5g0Lkf-TpctvuwqSxLByMnN4',
  },
  {
    pattern: /\b(?:electronic\s+dance\s+music)\b/i,
    browseId: 'VLRDCLAK5uy_ntIE9b2pz2SvPq_Ky2l_M4pBK5Bsv1quM',
  },
  {
    pattern: /\b(?:hip[\s-]*hop\s+r&b\s+hits)\b/i,
    browseId: 'VLRDCLAK5uy_k1VVBVsS6pu1pVkYZK2B0EWic3i4j_TY4',
  },
];

const normalizeSearchText = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const stripVersionQualifiers = (title: string): string =>
  normalizeSearchText(
    title
      .replace(/\s*\([^)]*\)/g, ' ')
      .replace(/\s*\[[^\]]*\]/g, ' ')
      .replace(
        /\s*-\s*(?:remaster(?:ed)?|live|acoustic|version|edit|mix|mono|stereo).*$/i,
        ' ',
      ),
  );

const AMATEUR_TITLE_REGEX =
  /\b(?:cover|covered\s+by|cover\s+by|karaoke|tribute|tributo|parody|parodia|8\s*bit|nightcore|sped\s+up|slowed|reverb|bass\s+boosted|backing\s+track|piano\s+version|guitar\s+version|instrumental\s+version|version\s+acustica|mi\s+version|homenaje|imitacion|casero|ensayo|ringtone|lullaby\s+rendition|in\s+the\s+style\s+of|originally\s+performed\s+by|made\s+famous\s+by|spanglish|salsa\s+version|cumbia\s+version|bachata\s+version|reggae\s+version|type\s+beat)\b/i;

const SPAM_ARTIST_REGEX =
  /\b(?:billboard|top\s*\d+|top\s+hits|best\s+music\s+hits|popular\s+songs|party\s+hits|chart\s+hits|workout\s+hits|tiktok\s+hits|viral\s+hits|karaoke|tribute|cover|covers|lullaby|ringtone|backing\s+track|in\s+the\s+style|made\s+famous|hit\s+crew|hit\s+nation|sound\s+alike|various\s+artists)\b/i;

const SPAM_ALBUM_REGEX =
  /\b(?:playlist\s*20\d\d|remix\s+compilation|party\s+hits|costume\s+halloween|karaoke|tribute|cover\s+versions?|in\s+the\s+style\s+of|made\s+famous\s+by|lullaby\s+renditions?|top\s+\d+\s+global\s+top\s+hits)\b/i;

export const isLowQualityOrAmateurSong = (
  title: string,
  artists: string[],
  album?: string,
  query?: string,
): boolean => {
  const normalizedTitle = normalizeSearchText(title);
  const normalizedAlbum = album ? normalizeSearchText(album) : '';
  const normalizedQuery = query ? normalizeSearchText(query) : '';

  if (!normalizedTitle || normalizedTitle === 'unknown title') {
    return true;
  }

  if (
    AMATEUR_TITLE_REGEX.test(normalizedTitle) &&
    (!normalizedQuery || !AMATEUR_TITLE_REGEX.test(normalizedQuery))
  ) {
    return true;
  }

  if (normalizedAlbum && SPAM_ALBUM_REGEX.test(normalizedAlbum)) {
    return true;
  }

  const normalizedArtists = artists
    .map((artist) => normalizeSearchText(artist))
    .filter(Boolean);

  if (
    normalizedArtists.length === 0 ||
    normalizedArtists.every((artist) => artist === 'unknown artist')
  ) {
    return true;
  }

  for (const artist of normalizedArtists) {
    if (SPAM_ARTIST_REGEX.test(artist) || /\bacoustic$/.test(artist)) {
      return true;
    }
  }

  if (normalizedQuery) {
    const coreTitle = stripVersionQualifiers(title);
    if (coreTitle.length >= 3 && normalizedQuery.includes(coreTitle)) {
      const remainder = normalizedQuery
        .replace(coreTitle, ' ')
        .replace(
          /\b(?:radio|mix|hits|best|songs|top|official|audio|video|lyrics)\b/g,
          ' ',
        )
        .replace(/\s+/g, ' ')
        .trim();

      const remainderTokens = remainder
        .split(' ')
        .filter(
          (token) =>
            token.length >= 2 && !['the', 'and', 'feat', 'ft'].includes(token),
        );

      if (remainderTokens.length > 0) {
        const artistMatchesRemainder = normalizedArtists.some(
          (artist) =>
            artist.includes(remainder) ||
            remainder.includes(artist) ||
            remainderTokens.some((token) => artist.includes(token)),
        );
        if (!artistMatchesRemainder) {
          return true;
        }
      }
    }

    const queryWithoutGeneric = normalizedQuery
      .replace(
        /\b(?:radio|mix|hits|best|songs|top|official|audio|video|lyrics)\b/g,
        ' ',
      )
      .replace(/\s+/g, ' ')
      .trim();

    if (
      queryWithoutGeneric.length >= 3 &&
      title.includes(' - ') &&
      normalizedTitle.includes(queryWithoutGeneric)
    ) {
      const artistMatchesQuery = normalizedArtists.some(
        (artist) =>
          artist.includes(queryWithoutGeneric) ||
          queryWithoutGeneric.includes(artist),
      );
      if (!artistMatchesQuery) {
        return true;
      }
    }
  }

  return false;
};

export const parseDurationToMs = (
  durationString?: string,
): number | undefined => {
  if (!durationString) {
    return undefined;
  }

  const parts = durationString
    .trim()
    .split(':')
    .map((segment) => Number.parseInt(segment, DECIMAL_RADIX));

  if (parts.some((segment) => Number.isNaN(segment))) {
    return undefined;
  }

  if (parts.length === 2) {
    const minutes = parts[FIRST_INDEX];
    const seconds = parts[SECOND_INDEX];
    return (minutes * SECONDS_PER_MINUTE + seconds) * MILLISECONDS_PER_SECOND;
  }

  if (parts.length === 3) {
    const hours = parts[FIRST_INDEX];
    const minutes = parts[SECOND_INDEX];
    const seconds = parts[2];
    return (
      (hours * SECONDS_PER_HOUR + minutes * SECONDS_PER_MINUTE + seconds) *
      MILLISECONDS_PER_SECOND
    );
  }

  return undefined;
};

const extractVideoId = (
  item: InnerTubeResponsiveListItem,
): string | undefined => {
  const watchEndpointId =
    item.overlay?.musicItemThumbnailOverlayRenderer?.content
      ?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint?.videoId;
  if (watchEndpointId) {
    return watchEndpointId;
  }

  const columnEndpointId =
    item.flexColumns?.[FIRST_INDEX]?.musicResponsiveListItemFlexColumnRenderer
      ?.text?.runs?.[FIRST_INDEX]?.navigationEndpoint?.watchEndpoint?.videoId;
  if (columnEndpointId) {
    return columnEndpointId;
  }

  return item.playlistItemData?.videoId;
};

const readMusicVideoType = (
  endpoint: InnerTubeWatchEndpoint | undefined,
): string | undefined =>
  endpoint?.watchEndpointMusicSupportedConfigs?.watchEndpointMusicConfig
    ?.musicVideoType;

const extractMusicVideoType = (
  item: InnerTubeResponsiveListItem,
): string | undefined =>
  readMusicVideoType(
    item.overlay?.musicItemThumbnailOverlayRenderer?.content
      ?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint,
  ) ??
  readMusicVideoType(
    item.flexColumns?.[FIRST_INDEX]?.musicResponsiveListItemFlexColumnRenderer
      ?.text?.runs?.[FIRST_INDEX]?.navigationEndpoint?.watchEndpoint,
  );

const readPanelVideoType = (
  renderer: InnerTubePlaylistPanelVideo | undefined,
): string | undefined =>
  readMusicVideoType(renderer?.navigationEndpoint?.watchEndpoint);

const listPanelRenderers = (
  entry: InnerTubePlaylistPanelEntry,
): InnerTubePlaylistPanelVideo[] => {
  const wrapper = entry.playlistPanelVideoWrapperRenderer;
  const renderers = [
    entry.playlistPanelVideoRenderer,
    wrapper?.primaryRenderer?.playlistPanelVideoRenderer,
    ...(wrapper?.counterpart ?? []).map(
      (counterpart) =>
        counterpart.counterpartRenderer?.playlistPanelVideoRenderer,
    ),
  ];
  return renderers.filter((renderer): renderer is InnerTubePlaylistPanelVideo =>
    Boolean(renderer?.videoId),
  );
};

const extractPanelEntries = (
  response: InnerTubeWatchNextResponse,
): InnerTubePlaylistPanelEntry[] =>
  response.contents?.singleColumnMusicWatchNextResultsRenderer?.tabbedRenderer
    ?.watchNextTabbedResultsRenderer?.tabs?.[FIRST_INDEX]?.tabRenderer?.content
    ?.musicQueueRenderer?.content?.playlistPanelRenderer?.contents || [];

const normalizedArtistsOverlap = (
  candidateArtists: string[],
  targetArtists: string[],
): boolean => {
  const normalizedTargets = targetArtists
    .map((artist) => normalizeSearchText(artist))
    .filter(Boolean);
  if (normalizedTargets.length === 0) {
    return true;
  }
  return candidateArtists
    .map((artist) => normalizeSearchText(artist))
    .filter(Boolean)
    .some((candidate) =>
      normalizedTargets.some(
        (target) => candidate.includes(target) || target.includes(candidate),
      ),
    );
};

const stripArtistPrefix = (title: string, artists: string[]): string => {
  const separatorIndex = title.indexOf(' - ');
  if (separatorIndex <= 0) {
    return title;
  }
  const prefix = normalizeSearchText(title.slice(0, separatorIndex));
  const matchesArtist = artists
    .map((artist) => normalizeSearchText(artist))
    .some(
      (artist) =>
        artist && (prefix.includes(artist) || artist.includes(prefix)),
    );
  return matchesArtist ? title.slice(separatorIndex + 3) : title;
};

const extractThumbnailUrl = (
  item: InnerTubeResponsiveListItem,
): string | undefined => {
  const thumbnails =
    item.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails;
  if (!thumbnails || thumbnails.length === 0) {
    return undefined;
  }
  const lastThumbnail = thumbnails[thumbnails.length - 1];
  return lastThumbnail.url;
};

const extractBrowseId = (
  item: InnerTubeResponsiveListItem,
): string | undefined => {
  if (item.navigationEndpoint?.browseEndpoint?.browseId) {
    return item.navigationEndpoint.browseEndpoint.browseId;
  }

  const firstColumn =
    item.flexColumns?.[FIRST_INDEX]?.musicResponsiveListItemFlexColumnRenderer;
  const runs = firstColumn?.text?.runs || [];
  for (const run of runs) {
    if (run.navigationEndpoint?.browseEndpoint?.browseId) {
      return run.navigationEndpoint.browseEndpoint.browseId;
    }
  }

  const secondColumn =
    item.flexColumns?.[SECOND_INDEX]?.musicResponsiveListItemFlexColumnRenderer;
  const secondRuns = secondColumn?.text?.runs || [];
  for (const run of secondRuns) {
    if (run.navigationEndpoint?.browseEndpoint?.browseId) {
      return run.navigationEndpoint.browseEndpoint.browseId;
    }
  }

  return undefined;
};

type FetchFunction = (
  url: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

const EXPLORE_CACHE_TTL_MS = 5 * 60 * 1000;

export class YtMusicClient {
  private fetchImplementation: FetchFunction;
  private knownVideoTypes = new Map<string, string>();
  private exploreCache: {
    data: YtMusicExploreResult;
    fetchedAt: number;
  } | null = null;
  private exploreInFlight: Promise<YtMusicExploreResult> | null = null;

  constructor(fetchImplementation?: FetchFunction) {
    this.fetchImplementation = fetchImplementation ?? fetch;
  }

  private rememberVideoType(videoId: string, videoType: string | undefined) {
    if (videoType) {
      this.knownVideoTypes.set(videoId, videoType);
    }
  }

  getKnownVideoType(videoId: string): string | undefined {
    return this.knownVideoTypes.get(videoId);
  }

  async getMusicVideoType(videoId: string): Promise<string | undefined> {
    const known = this.knownVideoTypes.get(videoId);
    if (known) {
      return known;
    }
    try {
      const response = await this.postRequest<InnerTubeWatchNextResponse>(
        'next',
        { videoId },
      );
      for (const entry of extractPanelEntries(response)) {
        for (const renderer of listPanelRenderers(entry)) {
          this.rememberVideoType(
            renderer.videoId as string,
            readPanelVideoType(renderer),
          );
        }
      }
    } catch {
      return undefined;
    }
    return this.knownVideoTypes.get(videoId);
  }

  async findSongVersion(
    title: string,
    artists: string[],
  ): Promise<YtMusicSong | undefined> {
    const searchableTitle = cleanVideoTitle(stripArtistPrefix(title, artists));
    const primaryArtist = artists[FIRST_INDEX] ?? '';
    const query = `${primaryArtist} ${searchableTitle}`.trim();
    if (!query) {
      return undefined;
    }

    const songs = await this.searchSongs(query, SONG_VERSION_SEARCH_LIMIT);
    const targetCore = stripVersionQualifiers(searchableTitle);
    const audioSongs = songs.filter(
      (song) =>
        !isVideoClipType(song.videoType) &&
        normalizedArtistsOverlap(song.artists, artists),
    );

    const exactMatch = audioSongs.find(
      (song) => stripVersionQualifiers(song.title) === targetCore,
    );
    if (exactMatch) {
      return exactMatch;
    }

    if (targetCore.length < MIN_LOOSE_TITLE_MATCH_LENGTH) {
      return undefined;
    }
    return audioSongs.find((song) => {
      const songCore = stripVersionQualifiers(song.title);
      return (
        songCore.length >= MIN_LOOSE_TITLE_MATCH_LENGTH &&
        (songCore.includes(targetCore) || targetCore.includes(songCore))
      );
    });
  }

  private async postRequest<T>(
    endpoint: string,
    payload: Record<string, unknown>,
  ): Promise<T> {
    const requestUrl = `${YTM_BASE_URL}/${endpoint}`;
    const requestBody = {
      context: {
        client: {
          clientName: CLIENT_NAME,
          clientVersion: CLIENT_VERSION,
          hl: DEFAULT_LOCALE,
          gl: DEFAULT_COUNTRY,
        },
      },
      ...payload,
    };

    const response = await this.fetchImplementation(requestUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      throw new Error(
        `YouTube Music API request failed: ${response.status} ${response.statusText}`,
      );
    }

    return (await response.json()) as T;
  }

  private async resolveOfficialPlaylistSongs(
    query: string,
    resultLimit: number,
  ): Promise<YtMusicSong[]> {
    const matchedEditorial = EDITORIAL_PLAYLIST_MAP.find((entry) =>
      entry.pattern.test(query),
    );
    let targetBrowseId = matchedEditorial?.browseId;

    if (!targetBrowseId) {
      try {
        const playlistSearch = await this.postRequest<InnerTubeSearchResponse>(
          'search',
          {
            query,
            params: FEATURED_PLAYLIST_SEARCH_PARAMS,
          },
        );
        const sections =
          playlistSearch.contents?.tabbedSearchResultsRenderer?.tabs?.[
            FIRST_INDEX
          ]?.tabRenderer?.content?.sectionListRenderer?.contents || [];
        const shelf = sections.find(
          (section) => section.musicShelfRenderer,
        )?.musicShelfRenderer;
        for (const entry of shelf?.contents || []) {
          const item = entry.musicResponsiveListItemRenderer;
          if (!item) {
            continue;
          }
          const candidateBrowseId = extractBrowseId(item);
          if (candidateBrowseId) {
            targetBrowseId = candidateBrowseId;
            break;
          }
        }
      } catch {
        targetBrowseId = undefined;
      }
    }

    if (!targetBrowseId) {
      return [];
    }

    try {
      const playlist = await this.getPlaylist(targetBrowseId);
      return playlist.tracks.slice(0, resultLimit).map((track) => ({
        id: track.id,
        title: track.title,
        artists: track.artists,
        album: track.album,
        durationMs: track.durationMs,
        thumbnail: track.thumbnail,
        videoType: track.videoType,
      }));
    } catch {
      return [];
    }
  }

  async searchSongs(query: string, resultLimit = 20): Promise<YtMusicSong[]> {
    const response = await this.postRequest<InnerTubeSearchResponse>('search', {
      query,
      params: SONG_SEARCH_PARAMS,
    });

    const sections =
      response.contents?.tabbedSearchResultsRenderer?.tabs?.[FIRST_INDEX]
        ?.tabRenderer?.content?.sectionListRenderer?.contents || [];

    const musicShelf = sections.find(
      (section) => section.musicShelfRenderer,
    )?.musicShelfRenderer;

    const songs: YtMusicSong[] = [];
    const seenCoreTitles = new Set<string>();

    for (const entry of musicShelf?.contents || []) {
      const item = entry.musicResponsiveListItemRenderer;
      if (!item) {
        continue;
      }

      const videoId = extractVideoId(item);
      if (!videoId) {
        continue;
      }

      const videoType = extractMusicVideoType(item);
      this.rememberVideoType(videoId, videoType);
      if (isVideoClipType(videoType)) {
        continue;
      }

      const title =
        item.flexColumns?.[FIRST_INDEX]
          ?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[FIRST_INDEX]
          ?.text ?? 'Unknown Title';

      const secondaryRuns =
        item.flexColumns?.[SECOND_INDEX]
          ?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];

      const artists: string[] = [];
      let album: string | undefined;
      let durationText: string | undefined;
      let isUserChannelUpload = false;

      for (const run of secondaryRuns) {
        const pageType =
          run.navigationEndpoint?.browseEndpoint
            ?.browseEndpointContextSupportedConfigs
            ?.browseEndpointContextMusicConfig?.pageType;

        if (
          pageType === 'MUSIC_PAGE_TYPE_USER_CHANNEL' ||
          /\b(?:views|vistas|visualizaciones)\b/i.test(run.text)
        ) {
          isUserChannelUpload = true;
        } else if (pageType === 'MUSIC_PAGE_TYPE_ARTIST') {
          artists.push(run.text);
        } else if (pageType === 'MUSIC_PAGE_TYPE_ALBUM') {
          album = run.text;
        } else if (/^\d+:\d+(:\d+)?$/.test(run.text.trim())) {
          durationText = run.text.trim();
        }
      }

      if (isUserChannelUpload) {
        continue;
      }

      if (artists.length === 0 && secondaryRuns.length > 0) {
        const firstRunText = secondaryRuns[FIRST_INDEX]?.text?.trim();
        if (
          firstRunText &&
          firstRunText !== '•' &&
          firstRunText.toLowerCase() !== 'song' &&
          firstRunText.toLowerCase() !== 'video'
        ) {
          artists.push(firstRunText);
        }
      }

      const thumbnail = extractThumbnailUrl(item);
      const durationMs = parseDurationToMs(durationText);

      const isLive = item.badges?.some((badge) => {
        const badgeStr = JSON.stringify(badge);
        return badgeStr.includes('LIVE');
      });

      if (
        isLive ||
        !durationMs ||
        durationMs < MIN_SONG_DURATION_MS ||
        durationMs > MAX_SONG_DURATION_MS
      ) {
        continue;
      }

      const effectiveArtists =
        artists.length > 0 ? artists : ['Unknown Artist'];

      if (isLowQualityOrAmateurSong(title, effectiveArtists, album, query)) {
        continue;
      }

      const coreTitle = stripVersionQualifiers(title);
      if (coreTitle.length >= 3 && seenCoreTitles.has(coreTitle)) {
        continue;
      }
      if (coreTitle.length >= 3) {
        seenCoreTitles.add(coreTitle);
      }

      songs.push({
        id: videoId,
        title,
        artists: effectiveArtists,
        album,
        durationMs,
        thumbnail,
        videoType,
      });

      if (songs.length >= resultLimit) {
        break;
      }
    }

    const isChartOrEditorialQuery =
      EDITORIAL_PLAYLIST_MAP.some((entry) => entry.pattern.test(query)) ||
      /\b(?:billboard|top\s+\d+|top\s+hits|chart\s+hits|today'?s\s+hits)\b/i.test(
        query,
      );

    if (isChartOrEditorialQuery && songs.length < Math.min(resultLimit, 5)) {
      const playlistSongs = await this.resolveOfficialPlaylistSongs(
        query,
        resultLimit,
      );
      if (playlistSongs.length > 0) {
        return playlistSongs;
      }
    }

    return songs;
  }

  async searchAlbums(query: string, resultLimit = 20): Promise<YtMusicAlbum[]> {
    const response = await this.postRequest<InnerTubeSearchResponse>('search', {
      query,
      params: ALBUM_SEARCH_PARAMS,
    });

    const sections =
      response.contents?.tabbedSearchResultsRenderer?.tabs?.[FIRST_INDEX]
        ?.tabRenderer?.content?.sectionListRenderer?.contents || [];

    const musicShelf = sections.find(
      (section) => section.musicShelfRenderer,
    )?.musicShelfRenderer;
    if (!musicShelf || !musicShelf.contents) {
      return [];
    }

    const albums: YtMusicAlbum[] = [];

    for (const entry of musicShelf.contents) {
      const item = entry.musicResponsiveListItemRenderer;
      if (!item) {
        continue;
      }

      const browseId = extractBrowseId(item);
      if (!browseId) {
        continue;
      }

      const title =
        item.flexColumns?.[FIRST_INDEX]
          ?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[FIRST_INDEX]
          ?.text ?? 'Unknown Album';

      const secondaryRuns =
        item.flexColumns?.[SECOND_INDEX]
          ?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];

      const artists: string[] = [];
      let releaseYear: string | undefined;

      for (const run of secondaryRuns) {
        const text = run.text.trim();
        if (/^\d{4}$/.test(text)) {
          releaseYear = text;
        } else if (
          text !== '•' &&
          text.toLowerCase() !== 'album' &&
          text.toLowerCase() !== 'ep' &&
          text.toLowerCase() !== 'single'
        ) {
          artists.push(text);
        }
      }

      const thumbnail = extractThumbnailUrl(item);

      albums.push({
        id: browseId,
        title,
        artists: artists.length > 0 ? artists : ['Unknown Artist'],
        year: releaseYear,
        thumbnail,
      });

      if (albums.length >= resultLimit) {
        break;
      }
    }

    return albums;
  }

  async searchArtists(
    query: string,
    resultLimit = 10,
  ): Promise<YtMusicArtist[]> {
    const response = await this.postRequest<InnerTubeSearchResponse>('search', {
      query,
      params: ARTIST_SEARCH_PARAMS,
    });

    const sections =
      response.contents?.tabbedSearchResultsRenderer?.tabs?.[FIRST_INDEX]
        ?.tabRenderer?.content?.sectionListRenderer?.contents || [];

    const musicShelf = sections.find(
      (section) => section.musicShelfRenderer,
    )?.musicShelfRenderer;
    if (!musicShelf || !musicShelf.contents) {
      return [];
    }

    const artists: YtMusicArtist[] = [];

    for (const entry of musicShelf.contents) {
      const item = entry.musicResponsiveListItemRenderer;
      if (!item) {
        continue;
      }

      const browseId = extractBrowseId(item);
      if (!browseId) {
        continue;
      }

      const name =
        item.flexColumns?.[FIRST_INDEX]
          ?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[FIRST_INDEX]
          ?.text ?? 'Unknown Artist';

      const secondaryRuns =
        item.flexColumns?.[SECOND_INDEX]
          ?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];

      let subscribersText: string | undefined;
      for (const run of secondaryRuns) {
        const text = run.text.trim();
        if (
          text.toLowerCase().includes('subscribers') ||
          text.toLowerCase().includes('audience')
        ) {
          subscribersText = text;
        }
      }

      const thumbnail = extractThumbnailUrl(item);

      artists.push({
        id: browseId,
        name,
        subscribers: subscribersText,
        thumbnail,
      });

      if (artists.length >= resultLimit) {
        break;
      }
    }

    return artists;
  }

  async getAlbum(browseId: string): Promise<YtMusicAlbumDetails> {
    const response = await this.postRequest<InnerTubeBrowseResponse>('browse', {
      browseId,
    });

    let albumTitle = 'Unknown Album';
    const albumArtists: string[] = [];
    let releaseYear: string | undefined;
    let albumThumbnail: string | undefined;

    const twoColumn = response.contents?.twoColumnBrowseResultsRenderer;
    const tabContents =
      twoColumn?.tabs?.[FIRST_INDEX]?.tabRenderer?.content?.sectionListRenderer
        ?.contents || [];

    const responsiveHeader = tabContents.find(
      (section) => section.musicResponsiveHeaderRenderer,
    )?.musicResponsiveHeaderRenderer;

    if (responsiveHeader) {
      albumTitle =
        responsiveHeader.title?.runs?.[FIRST_INDEX]?.text ?? albumTitle;

      const straplineRuns = responsiveHeader.straplineTextOne?.runs || [];
      for (const run of straplineRuns) {
        const text = run.text.trim();
        if (text && text !== '•') {
          albumArtists.push(text);
        }
      }

      const subtitleRuns = responsiveHeader.subtitle?.runs || [];
      for (const run of subtitleRuns) {
        const text = run.text.trim();
        if (/^\d{4}$/.test(text)) {
          releaseYear = text;
        } else if (
          albumArtists.length === 0 &&
          text !== '•' &&
          text.toLowerCase() !== 'album' &&
          text.toLowerCase() !== 'ep' &&
          text.toLowerCase() !== 'single'
        ) {
          albumArtists.push(text);
        }
      }

      const headerThumbnails =
        responsiveHeader.thumbnail?.musicThumbnailRenderer?.thumbnail
          ?.thumbnails;
      if (headerThumbnails && headerThumbnails.length > 0) {
        albumThumbnail = headerThumbnails[headerThumbnails.length - 1].url;
      }
    }

    const secondaryShelves =
      twoColumn?.secondaryContents?.sectionListRenderer?.contents || [];
    const trackShelf = secondaryShelves.find(
      (section) => section.musicShelfRenderer,
    )?.musicShelfRenderer;

    const rawTrackItems = trackShelf?.contents || [];
    const tracks: YtMusicAlbumTrack[] = [];
    let currentTrackNumber = 1;

    for (const trackEntry of rawTrackItems) {
      const item = trackEntry.musicResponsiveListItemRenderer;
      if (!item) {
        continue;
      }

      const videoId = extractVideoId(item);
      if (!videoId) {
        continue;
      }
      this.rememberVideoType(videoId, extractMusicVideoType(item));

      const trackTitle =
        item.flexColumns?.[FIRST_INDEX]
          ?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[FIRST_INDEX]
          ?.text ?? `Track ${currentTrackNumber}`;

      const trackSecondaryRuns =
        item.flexColumns?.[SECOND_INDEX]
          ?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
      const trackArtists: string[] = [];
      for (const run of trackSecondaryRuns) {
        const text = run.text.trim();
        if (text && text !== '•') {
          trackArtists.push(text);
        }
      }

      const effectiveArtists =
        trackArtists.length > 0
          ? trackArtists
          : albumArtists.length > 0
            ? albumArtists
            : ['Unknown Artist'];

      const fixedRuns =
        item.fixedColumns?.[FIRST_INDEX]
          ?.musicResponsiveListItemFixedColumnRenderer?.text?.runs || [];
      const durationText = fixedRuns[FIRST_INDEX]?.text;
      const durationMs = parseDurationToMs(durationText);

      tracks.push({
        id: videoId,
        title: trackTitle,
        artists: effectiveArtists,
        durationMs,
        trackNumber: currentTrackNumber,
      });

      currentTrackNumber += 1;
    }

    return {
      id: browseId,
      title: albumTitle,
      artists: albumArtists.length > 0 ? albumArtists : ['Unknown Artist'],
      year: releaseYear,
      thumbnail: albumThumbnail,
      tracks,
    };
  }

  async getArtist(browseId: string): Promise<YtMusicArtistDetails> {
    const response = await this.postRequest<InnerTubeBrowseResponse>('browse', {
      browseId,
    });

    const immersiveHeader =
      response.header?.musicImmersiveHeaderRenderer ||
      response.header?.musicVisualHeaderRenderer;

    const artistName =
      immersiveHeader?.title?.runs?.[FIRST_INDEX]?.text ?? 'Unknown Artist';
    const artistBio = immersiveHeader?.description?.runs?.[FIRST_INDEX]?.text;

    let artistThumbnail: string | undefined;
    const thumbnails =
      immersiveHeader?.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails;
    if (thumbnails && thumbnails.length > 0) {
      artistThumbnail = thumbnails[thumbnails.length - 1].url;
    }

    const sections =
      response.contents?.singleColumnBrowseResultsRenderer?.tabs?.[FIRST_INDEX]
        ?.tabRenderer?.content?.sectionListRenderer?.contents || [];

    const topTracks: YtMusicSong[] = [];
    const albums: YtMusicAlbum[] = [];
    const relatedArtists: YtMusicArtist[] = [];

    for (const section of sections) {
      const shelf = section.musicShelfRenderer;
      const carouselShelf = section.musicCarouselShelfRenderer;

      const shelfTitle =
        shelf?.title?.runs?.[FIRST_INDEX]?.text?.toLowerCase() ||
        carouselShelf?.header?.musicCarouselShelfBasicHeaderRenderer?.title?.runs?.[
          FIRST_INDEX
        ]?.text?.toLowerCase() ||
        '';

      if (shelfTitle.includes('top songs') || shelfTitle.includes('songs')) {
        const items = shelf?.contents || carouselShelf?.contents || [];
        for (const entry of items) {
          const item = entry.musicResponsiveListItemRenderer;
          if (!item) {
            continue;
          }
          const videoId = extractVideoId(item);
          if (!videoId) {
            continue;
          }
          const videoType = extractMusicVideoType(item);
          this.rememberVideoType(videoId, videoType);
          if (isVideoClipType(videoType)) {
            continue;
          }
          const songTitle =
            item.flexColumns?.[FIRST_INDEX]
              ?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[
              FIRST_INDEX
            ]?.text ?? 'Unknown Song';
          const thumbnail = extractThumbnailUrl(item);

          topTracks.push({
            id: videoId,
            title: cleanVideoTitle(songTitle),
            artists: [artistName],
            thumbnail,
            videoType,
          });
        }
      } else if (
        shelfTitle.includes('albums') ||
        shelfTitle.includes('singles')
      ) {
        const items = carouselShelf?.contents || [];
        for (const entry of items) {
          const twoRowItem = entry.musicTwoRowItemRenderer;
          if (!twoRowItem) {
            continue;
          }
          const albumBrowseId =
            twoRowItem.navigationEndpoint?.browseEndpoint?.browseId;
          if (!albumBrowseId) {
            continue;
          }
          const albumTitle =
            twoRowItem.title?.runs?.[FIRST_INDEX]?.text ?? 'Unknown Album';
          const albumYear = twoRowItem.subtitle?.runs?.find((run) =>
            /^\d{4}$/.test(run.text.trim()),
          )?.text;
          const albumThumbnails =
            twoRowItem.thumbnailRenderer?.musicThumbnailRenderer?.thumbnail
              ?.thumbnails;
          const thumbnail =
            albumThumbnails && albumThumbnails.length > 0
              ? albumThumbnails[albumThumbnails.length - 1].url
              : undefined;

          albums.push({
            id: albumBrowseId,
            title: albumTitle,
            artists: [artistName],
            year: albumYear,
            thumbnail,
          });
        }
      } else if (
        shelfTitle.includes('fans might also like') ||
        shelfTitle.includes('related')
      ) {
        const items = carouselShelf?.contents || [];
        for (const entry of items) {
          const twoRowItem = entry.musicTwoRowItemRenderer;
          if (!twoRowItem) {
            continue;
          }
          const relatedBrowseId =
            twoRowItem.navigationEndpoint?.browseEndpoint?.browseId;
          if (!relatedBrowseId) {
            continue;
          }
          const relatedName =
            twoRowItem.title?.runs?.[FIRST_INDEX]?.text ?? 'Unknown Artist';
          const relatedThumbnails =
            twoRowItem.thumbnailRenderer?.musicThumbnailRenderer?.thumbnail
              ?.thumbnails;
          const thumbnail =
            relatedThumbnails && relatedThumbnails.length > 0
              ? relatedThumbnails[relatedThumbnails.length - 1].url
              : undefined;

          relatedArtists.push({
            id: relatedBrowseId,
            name: relatedName,
            thumbnail,
          });
        }
      }
    }

    return {
      id: browseId,
      name: artistName,
      bio: artistBio,
      thumbnail: artistThumbnail,
      topTracks,
      albums,
      relatedArtists,
    };
  }

  async getPlaylist(playlistId: string): Promise<YtMusicPlaylistDetails> {
    const browseId = playlistId.startsWith('VL')
      ? playlistId
      : `VL${playlistId}`;
    const response = await this.postRequest<InnerTubeBrowseResponse>('browse', {
      browseId,
    });

    let playlistTitle = 'Unknown Playlist';
    let playlistDescription: string | undefined;
    let playlistAuthor: string | undefined;
    let playlistThumbnail: string | undefined;

    const twoColumn = response.contents?.twoColumnBrowseResultsRenderer;
    const tabContents =
      twoColumn?.tabs?.[FIRST_INDEX]?.tabRenderer?.content?.sectionListRenderer
        ?.contents || [];

    const header =
      tabContents[FIRST_INDEX]?.musicResponsiveHeaderRenderer ??
      response.header?.musicDetailHeaderRenderer ??
      response.header?.musicResponsiveHeaderRenderer;

    if (header) {
      playlistTitle = header.title?.runs?.[FIRST_INDEX]?.text ?? playlistTitle;
      playlistDescription =
        header.subtitle?.runs?.map((run) => run.text).join('') ?? undefined;
      playlistAuthor =
        (
          header as unknown as {
            straplineTextOne?: { runs?: Array<{ text?: string }> };
          }
        )?.straplineTextOne?.runs?.[FIRST_INDEX]?.text ??
        header.subtitle?.runs?.[FIRST_INDEX]?.text;

      const headerThumbnails =
        header.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails;
      if (headerThumbnails && headerThumbnails.length > 0) {
        playlistThumbnail = headerThumbnails[headerThumbnails.length - 1].url;
      }
    }

    const secondaryShelves =
      twoColumn?.secondaryContents?.sectionListRenderer?.contents || [];
    const playlistShelf = secondaryShelves.find(
      (section) =>
        (section as unknown as { musicPlaylistShelfRenderer?: unknown })
          .musicPlaylistShelfRenderer ?? section.musicShelfRenderer,
    );

    const shelfContent =
      (
        playlistShelf as unknown as {
          musicPlaylistShelfRenderer?: {
            contents?: Array<{
              musicResponsiveListItemRenderer?: InnerTubeResponsiveListItem;
            }>;
          };
        }
      )?.musicPlaylistShelfRenderer?.contents ??
      playlistShelf?.musicShelfRenderer?.contents ??
      [];

    const tracks: YtMusicPlaylistTrack[] = [];

    for (const entry of shelfContent) {
      const item = entry.musicResponsiveListItemRenderer;
      if (!item) {
        continue;
      }

      const videoId = extractVideoId(item);
      if (!videoId) {
        continue;
      }

      const videoType = extractMusicVideoType(item);
      this.rememberVideoType(videoId, videoType);

      const title =
        item.flexColumns?.[FIRST_INDEX]
          ?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[FIRST_INDEX]
          ?.text ?? 'Unknown Track';

      const artistRuns =
        item.flexColumns?.[SECOND_INDEX]
          ?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
      const albumRuns =
        item.flexColumns?.[THIRD_INDEX]
          ?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];

      const artists: string[] = [];
      let album: string | undefined;
      let isUserChannelUpload = false;

      for (const run of [...artistRuns, ...albumRuns]) {
        const text = run.text.trim();
        const pageType =
          run.navigationEndpoint?.browseEndpoint
            ?.browseEndpointContextSupportedConfigs
            ?.browseEndpointContextMusicConfig?.pageType;
        if (
          pageType === 'MUSIC_PAGE_TYPE_USER_CHANNEL' ||
          /\b(?:views|vistas|visualizaciones)\b/i.test(text)
        ) {
          isUserChannelUpload = true;
        } else if (pageType === 'MUSIC_PAGE_TYPE_ALBUM') {
          album = text;
        } else if (
          albumRuns.includes(run) ||
          !text ||
          /^[\s,&•·/]+$/.test(text) ||
          text.toLowerCase() === 'song' ||
          text.toLowerCase() === 'video' ||
          /^\d+:\d+(:\d+)?$/.test(text)
        ) {
          continue;
        } else {
          artists.push(text);
        }
      }

      if (isUserChannelUpload) {
        continue;
      }

      const fixedRuns =
        item.fixedColumns?.[FIRST_INDEX]
          ?.musicResponsiveListItemFixedColumnRenderer?.text?.runs || [];
      const durationText = fixedRuns[FIRST_INDEX]?.text;
      const durationMs = parseDurationToMs(durationText);
      const thumbnail = extractThumbnailUrl(item);
      const effectiveArtists =
        artists.length > 0 ? artists : ['Unknown Artist'];

      if (isLowQualityOrAmateurSong(title, effectiveArtists, album)) {
        continue;
      }

      tracks.push({
        id: videoId,
        title,
        artists: effectiveArtists,
        album,
        durationMs,
        thumbnail,
        videoType,
      });
    }

    return {
      id: playlistId,
      title: playlistTitle,
      description: playlistDescription,
      author: playlistAuthor,
      thumbnail: playlistThumbnail,
      tracks,
    };
  }

  async getExplore(): Promise<YtMusicExploreResult> {
    if (
      this.exploreCache &&
      Date.now() - this.exploreCache.fetchedAt < EXPLORE_CACHE_TTL_MS
    ) {
      return this.exploreCache.data;
    }
    if (this.exploreInFlight) {
      return this.exploreInFlight;
    }

    const request = this.fetchExploreFresh();
    this.exploreInFlight = request;
    try {
      const data = await request;
      this.exploreCache = { data, fetchedAt: Date.now() };
      return data;
    } finally {
      this.exploreInFlight = null;
    }
  }

  private async fetchExploreFresh(): Promise<YtMusicExploreResult> {
    const response = await this.postRequest<InnerTubeBrowseResponse>('browse', {
      browseId: 'FEmusic_explore',
    });

    const topTracks: YtMusicSong[] = [];
    const newReleases: YtMusicAlbum[] = [];
    const editorialPlaylists: YtMusicPlaylistDetails[] = [];

    const tabs =
      response.contents?.singleColumnBrowseResultsRenderer?.tabs || [];
    const sections =
      tabs[FIRST_INDEX]?.tabRenderer?.content?.sectionListRenderer?.contents ||
      [];

    for (const section of sections) {
      const carousel = section.musicCarouselShelfRenderer;
      if (!carousel) {
        continue;
      }

      const headerTitle =
        carousel.header?.musicCarouselShelfBasicHeaderRenderer?.title?.runs?.[
          FIRST_INDEX
        ]?.text?.toLowerCase() || '';

      const items = carousel.contents || [];

      if (
        headerTitle.includes('new') ||
        headerTitle.includes('nuevo') ||
        headerTitle.includes('releases')
      ) {
        for (const item of items) {
          const twoRow = item.musicTwoRowItemRenderer;
          if (!twoRow) {
            continue;
          }
          const browseId = twoRow.navigationEndpoint?.browseEndpoint?.browseId;
          if (!browseId) {
            continue;
          }
          const title =
            twoRow.title?.runs?.[FIRST_INDEX]?.text ?? 'Unknown Album';
          const artistName =
            twoRow.subtitle?.runs?.[FIRST_INDEX]?.text ?? 'Unknown Artist';
          const thumbnails =
            twoRow.thumbnailRenderer?.musicThumbnailRenderer?.thumbnail
              ?.thumbnails;
          const thumbnail =
            thumbnails && thumbnails.length > 0
              ? thumbnails[thumbnails.length - 1].url
              : undefined;

          newReleases.push({
            id: browseId,
            title,
            artists: [artistName],
            thumbnail,
          });
        }
      } else if (
        headerTitle.includes('trend') ||
        headerTitle.includes('tendencia') ||
        headerTitle.includes('top')
      ) {
        for (const item of items) {
          const twoRow = item.musicTwoRowItemRenderer;
          const responsiveItem = item.musicResponsiveListItemRenderer;

          if (twoRow) {
            const videoId = twoRow.navigationEndpoint?.watchEndpoint?.videoId;
            if (!videoId) {
              continue;
            }
            const videoType = readMusicVideoType(
              twoRow.navigationEndpoint?.watchEndpoint,
            );
            this.rememberVideoType(videoId, videoType);
            const title =
              twoRow.title?.runs?.[FIRST_INDEX]?.text ?? 'Unknown Song';
            const artistName =
              twoRow.subtitle?.runs?.[FIRST_INDEX]?.text ?? 'Unknown Artist';
            const thumbnails =
              twoRow.thumbnailRenderer?.musicThumbnailRenderer?.thumbnail
                ?.thumbnails;
            const thumbnail =
              thumbnails && thumbnails.length > 0
                ? thumbnails[thumbnails.length - 1].url
                : undefined;

            topTracks.push({
              id: videoId,
              title,
              artists: [artistName],
              thumbnail,
              videoType,
            });
          } else if (responsiveItem) {
            const videoId = extractVideoId(responsiveItem);
            if (!videoId) {
              continue;
            }
            const videoType = extractMusicVideoType(responsiveItem);
            this.rememberVideoType(videoId, videoType);
            const title =
              responsiveItem.flexColumns?.[FIRST_INDEX]
                ?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[
                FIRST_INDEX
              ]?.text ?? 'Unknown Song';
            const artistName =
              responsiveItem.flexColumns?.[SECOND_INDEX]
                ?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[
                FIRST_INDEX
              ]?.text ?? 'Unknown Artist';
            const thumbnail = extractThumbnailUrl(responsiveItem);

            topTracks.push({
              id: videoId,
              title,
              artists: [artistName],
              thumbnail,
              videoType,
            });
          }
        }
      } else if (
        headerTitle.includes('mood') ||
        headerTitle.includes('ánimo') ||
        headerTitle.includes('genre') ||
        headerTitle.includes('playlist') ||
        headerTitle.includes('video')
      ) {
        for (const item of items) {
          const twoRow = item.musicTwoRowItemRenderer;
          if (!twoRow) {
            continue;
          }
          const browseId =
            twoRow.navigationEndpoint?.browseEndpoint?.browseId ??
            twoRow.navigationEndpoint?.watchEndpoint?.videoId;
          if (!browseId) {
            continue;
          }
          const title = twoRow.title?.runs?.[FIRST_INDEX]?.text ?? 'Playlist';
          const description = twoRow.subtitle?.runs?.[FIRST_INDEX]?.text;
          const thumbnails =
            twoRow.thumbnailRenderer?.musicThumbnailRenderer?.thumbnail
              ?.thumbnails;
          const thumbnail =
            thumbnails && thumbnails.length > 0
              ? thumbnails[thumbnails.length - 1].url
              : undefined;

          editorialPlaylists.push({
            id: browseId,
            title,
            description,
            thumbnail,
            tracks: [],
          });
        }
      }
    }

    if (topTracks.length === 0) {
      const fallback = await this.searchSongs('Top Global Hits', 20);
      topTracks.push(...fallback);
    }

    return { topTracks, newReleases, editorialPlaylists };
  }

  async getRecommendations(
    videoId: string,
    resultLimit = 20,
  ): Promise<YtMusicSong[]> {
    const response = await this.postRequest<InnerTubeWatchNextResponse>(
      'next',
      {
        videoId,
        playlistId: `RDAMVM${videoId}`,
      },
    );

    const items = extractPanelEntries(response);

    const recommendations: YtMusicSong[] = [];
    const seenCoreTitles = new Set<string>();

    for (const item of items) {
      const renderers = listPanelRenderers(item);
      for (const panelRenderer of renderers) {
        this.rememberVideoType(
          panelRenderer.videoId as string,
          readPanelVideoType(panelRenderer),
        );
      }
      const renderer =
        renderers.find((panelRenderer) =>
          isAudioOnlyVideoType(readPanelVideoType(panelRenderer)),
        ) ??
        renderers.find(
          (panelRenderer) => readPanelVideoType(panelRenderer) === undefined,
        );
      if (!renderer || !renderer.videoId || renderer.videoId === videoId) {
        continue;
      }

      const title = renderer.title?.runs?.[FIRST_INDEX]?.text ?? 'Unknown Song';
      const artistRuns = renderer.longBylineText?.runs || [];
      const artists: string[] = [];
      let album: string | undefined;
      let isUserChannelUpload = false;

      for (const run of artistRuns) {
        const text = run.text.trim();
        const pageType =
          run.navigationEndpoint?.browseEndpoint
            ?.browseEndpointContextSupportedConfigs
            ?.browseEndpointContextMusicConfig?.pageType;
        if (
          pageType === 'MUSIC_PAGE_TYPE_USER_CHANNEL' ||
          /\b(?:views|vistas|visualizaciones)\b/i.test(text)
        ) {
          isUserChannelUpload = true;
        } else if (pageType === 'MUSIC_PAGE_TYPE_ALBUM') {
          album = text;
        } else if (
          text &&
          text !== '•' &&
          artists.length === 0 &&
          !/^\d+:\d+(:\d+)?$/.test(text)
        ) {
          artists.push(text);
        }
      }

      if (isUserChannelUpload) {
        continue;
      }

      const durationText = renderer.lengthText?.runs?.[FIRST_INDEX]?.text;
      const durationMs = parseDurationToMs(durationText);
      if (
        durationMs !== undefined &&
        (durationMs < MIN_SONG_DURATION_MS || durationMs > MAX_SONG_DURATION_MS)
      ) {
        continue;
      }

      const effectiveArtists =
        artists.length > 0 ? artists : ['Unknown Artist'];

      if (isLowQualityOrAmateurSong(title, effectiveArtists, album)) {
        continue;
      }

      const coreTitle = stripVersionQualifiers(title);
      if (coreTitle.length >= 3 && seenCoreTitles.has(coreTitle)) {
        continue;
      }
      if (coreTitle.length >= 3) {
        seenCoreTitles.add(coreTitle);
      }

      const thumbnails = renderer.thumbnail?.thumbnails;
      const thumbnail =
        thumbnails && thumbnails.length > 0
          ? thumbnails[thumbnails.length - 1].url
          : undefined;

      recommendations.push({
        id: renderer.videoId,
        title,
        artists: effectiveArtists,
        album,
        durationMs,
        thumbnail,
        videoType: readPanelVideoType(renderer),
      });

      if (recommendations.length >= resultLimit) {
        break;
      }
    }

    return recommendations;
  }
}
