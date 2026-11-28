import { i18n } from '@aurora/i18n';
import type { Track, TrackRef } from '@aurora/model';
import type { MetadataProvider } from '@aurora/plugin-sdk';

import { useFavoritesStore } from '../stores/favoritesStore';
import { usePlaylistStore } from '../stores/playlistStore';
import { useQueueStore } from '../stores/queueStore';
import { useSettingsStore } from '../stores/settingsStore';
import { reportError } from '../utils/logging';
import { discoveryHost } from './discoveryHost';
import { eventBus } from './eventBus';
import {
  isTrackBlacklistedByList,
  normalizeTrackSignature,
  personalizationEngine,
  type UserListenRecord,
} from './personalizationEngine';
import { providersHost } from './providersHost';

const CONTEXT_SIZE = 10;
const RECOMMENDATION_LIMIT = 5;
const RECENT_PLAY_EXCLUSION_MS = 6 * 60 * 60 * 1000;

const sessionTrackIds = new Set<string>();
let autoplayRotationCounter = 0;
let isFetching = false;
let activeFetchPromise: Promise<Track[]> | null = null;

const buildRecentlyPlayedSet = (
  listens: UserListenRecord[],
  now: number,
): Set<string> => {
  const recentSet = new Set<string>();
  for (const record of listens) {
    if (
      record.lastPlayedAt > 0 &&
      now - record.lastPlayedAt < RECENT_PLAY_EXCLUSION_MS
    ) {
      if (record.trackId) {
        recentSet.add(record.trackId.toLowerCase().trim());
      }
      const signature = normalizeTrackSignature({
        title: record.title,
        artists: [{ name: record.artist }],
      });
      if (signature) {
        recentSet.add(signature);
      }
    }
  }
  return recentSet;
};

const isTrackInRecentSet = (track: Track, recentSet: Set<string>): boolean => {
  if (track.source?.id && recentSet.has(track.source.id.toLowerCase().trim())) {
    return true;
  }
  const signature = normalizeTrackSignature(track);
  return Boolean(signature && recentSet.has(signature));
};

const normalizeDiscoveryText = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const SPAM_OR_AMATEUR_ARTIST_REGEX =
  /\b(?:billboard|top\s*\d+|top\s+hits|best\s+music\s+hits|popular\s+songs|party\s+hits|chart\s+hits|workout\s+hits|tiktok\s+hits|viral\s+hits|karaoke|tribute|tributo|cover|covers|lullaby|ringtone|backing\s+track|in\s+the\s+style|made\s+famous|hit\s+crew|hit\s+nation|sound\s+alike|various\s+artists)\b/i;

const AMATEUR_OR_COVER_TITLE_REGEX =
  /\b(?:cover|covered\s+by|cover\s+by|karaoke|tribute|tributo|parody|parodia|8[\s-]*bit|nightcore|sped\s+up|slowed|reverb|bass\s+boosted|backing\s+track|piano\s+version|guitar\s+version|instrumental\s+version|version\s+acustica|mi\s+version|homenaje|imitacion|casero|ensayo|ringtone|lullaby\s+rendition|in\s+the\s+style\s+of|originally\s+performed\s+by|made\s+famous\s+by|spanglish|salsa\s+version|cumbia\s+version|bachata\s+version|reggae\s+version|type\s+beat)\b/i;

const SPAM_COMPILATION_ALBUM_REGEX =
  /\b(?:playlist\s*20\d\d|remix\s+compilation|party\s+hits|costume\s+halloween|karaoke|tribute|cover\s+versions?|in\s+the\s+style\s+of|made\s+famous\s+by|lullaby\s+renditions?|top\s+\d+\s+global\s+top\s+hits)\b/i;

export const isAmateurOrCoverTrack = (track: {
  title?: string;
  artists?: Array<{ name?: string }>;
  album?: { title?: string };
}): boolean => {
  const normalizedTitle = normalizeDiscoveryText(track.title ?? '');
  if (normalizedTitle && AMATEUR_OR_COVER_TITLE_REGEX.test(normalizedTitle)) {
    return true;
  }
  const normalizedAlbum = normalizeDiscoveryText(track.album?.title ?? '');
  if (normalizedAlbum && SPAM_COMPILATION_ALBUM_REGEX.test(normalizedAlbum)) {
    return true;
  }
  for (const artistEntry of track.artists ?? []) {
    const normalizedArtist = normalizeDiscoveryText(artistEntry.name ?? '');
    if (
      normalizedArtist &&
      (SPAM_OR_AMATEUR_ARTIST_REGEX.test(normalizedArtist) ||
        /\bacoustic$/.test(normalizedArtist))
    ) {
      return true;
    }
  }
  return false;
};

export const getCleanTitleOnly = (rawTitle?: string): string =>
  (rawTitle ?? '')
    .toLowerCase()
    .replace(
      /\s*[([](?:official\s*(?:music\s*)?(?:video|audio|lyric\s*video|visualizer)|lyric\s*video|visualizer|audio|v[ií]deo\s*oficial|videoclip(?:\s*oficial)?|clip\s*oficial|performance\s*video|m\/v|mv|hd|hq|4k|remaster(?:ed)?(?:\s*\d{4})?|live(?:\s*at\s*[^)\]]*)?|acoustic|acustico|version|en\s+vivo|remix|edit|radio\s+edit|piano|guitar|instrumental)[)\]]/gi,
      '',
    )
    .replace(
      /\s*[-|]\s*(?:official\s*(?:music\s*)?(?:video|audio|lyric\s*video|visualizer)|v[ií]deo\s*oficial|videoclip(?:\s*oficial)?|performance\s*video|remaster(?:ed)?(?:\s*\d{4})?)\b.*$/gi,
      '',
    )
    .replace(/\s*[([]?(?:feat\.?|ft\.?)\s+[^)\]]+[)\]]?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

const getCanonicalTrackSignature = (track: Track): string => {
  const primaryArtist = (track.artists?.[0]?.name ?? '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  const normalizedTitle = getCleanTitleOnly(track.title);
  return normalizedTitle ? `${primaryArtist}::${normalizedTitle}` : '';
};

const getCleanTitleKey = (track: Track): string => {
  const normalizedTitle = getCleanTitleOnly(track.title);
  return normalizedTitle.length >= 3 ? `title-only::${normalizedTitle}` : '';
};

const resolveProviderArtistId = (
  providerId: string,
  candidateId: string | undefined,
  artistName: string,
): string => {
  if (
    providerId.includes('youtube') &&
    candidateId &&
    !candidateId.startsWith('UC') &&
    !candidateId.startsWith('FEmusic_')
  ) {
    return artistName;
  }
  return candidateId || artistName;
};

export const registerTrackInSet = (
  track: Track,
  targetSet: Set<string>,
): void => {
  if (track.source?.id) {
    targetSet.add(track.source.id.toLowerCase().trim());
  }
  const artist = (track.artists?.[0]?.name ?? '').toLowerCase().trim();
  const title = (track.title ?? '').toLowerCase().trim();
  if (title) {
    targetSet.add(`${artist}-${title}`);
  }
  const signature = getCanonicalTrackSignature(track);
  if (signature) {
    targetSet.add(signature);
  }
  const titleKey = getCleanTitleKey(track);
  if (titleKey) {
    targetSet.add(titleKey);
  }
};

export const isTrackInSet = (track: Track, targetSet: Set<string>): boolean => {
  if (track.source?.id && targetSet.has(track.source.id.toLowerCase().trim())) {
    return true;
  }
  const artist = (track.artists?.[0]?.name ?? '').toLowerCase().trim();
  const title = (track.title ?? '').toLowerCase().trim();
  if (title && targetSet.has(`${artist}-${title}`)) {
    return true;
  }
  const signature = getCanonicalTrackSignature(track);
  if (signature && targetSet.has(signature)) {
    return true;
  }
  const titleKey = getCleanTitleKey(track);
  if (titleKey && targetSet.has(titleKey)) {
    return true;
  }
  return false;
};

export const resetDiscoverySession = (): void => {
  sessionTrackIds.clear();
  autoplayRotationCounter = 0;
};

const trackRefToTrack = (ref: TrackRef): Track => ({
  title: ref.title,
  artists: ref.artists.map((artist) => ({
    name: artist.name,
    roles: [],
    source: artist.source,
  })),
  artwork: ref.artwork,
  source: ref.source,
});

type TaggedCandidate = {
  track: Track;
  source: 'topTracks' | 'related' | 'radio' | 'search';
};

export const getIntelligentAutoplayTracks = async (
  contextTracks: Track[],
  existingQueueIds: Set<string>,
  limit = RECOMMENDATION_LIMIT,
  recordInSession = true,
): Promise<Track[]> => {
  try {
    const rotationOffset = autoplayRotationCounter++;
    const [topArtists, topGenres, blacklist, seedTracks, listens] =
      await Promise.all([
        personalizationEngine.getTopArtists(),
        personalizationEngine.getTopGenres(5),
        personalizationEngine.getBlacklist(),
        personalizationEngine.getSeedTracks(6, rotationOffset),
        personalizationEngine.getListenRecords(),
      ]);
    const recentlyPlayedSet = buildRecentlyPlayedSet(listens, Date.now());

    const metadataProviders = providersHost.list(
      'metadata',
    ) as MetadataProvider[];
    const activeMetaId = providersHost.getActive('metadata');
    const provider =
      metadataProviders.find(
        (providerItem) => providerItem.id === activeMetaId,
      ) ?? metadataProviders[0];

    if (!provider) {
      return [];
    }

    const candidates: TaggedCandidate[] = [];

    const recentArtistNames = Array.from(
      new Set(
        contextTracks
          .map((trackItem) => trackItem.artists?.[0]?.name)
          .filter((name): name is string => Boolean(name && name.trim())),
      ),
    ).slice(-3);

    for (const artistName of recentArtistNames) {
      try {
        const resolved =
          await personalizationEngine.resolveArtistMetadata(artistName);
        const artistId = resolveProviderArtistId(
          provider.id,
          resolved.spotifyUri,
          artistName,
        );

        if (
          artistId &&
          provider.fetchArtistRelatedArtists &&
          provider.fetchArtistTopTracks
        ) {
          const related = await provider.fetchArtistRelatedArtists(artistId);
          for (const relatedArtist of (related ?? []).slice(0, 3)) {
            const relatedId = resolveProviderArtistId(
              provider.id,
              relatedArtist.source?.id,
              relatedArtist.name,
            );
            if (relatedId) {
              const tracks = await provider.fetchArtistTopTracks(relatedId);
              for (const trackRef of (tracks ?? []).slice(0, 2)) {
                candidates.push({
                  track: trackRefToTrack(trackRef),
                  source: 'related',
                });
              }
            }
          }
        }

        if (artistId && provider.fetchArtistTopTracks) {
          const tracks = await provider.fetchArtistTopTracks(artistId);
          for (const trackRef of (tracks ?? []).slice(0, 3)) {
            candidates.push({
              track: trackRefToTrack(trackRef),
              source: 'topTracks',
            });
          }
        }
      } catch {
        void 0;
      }
    }

    if (provider.fetchArtistTopTracks && topArtists.length > 0) {
      const artistPool = topArtists.slice(0, 10);
      const selectedTopArtists =
        artistPool.length > 3
          ? [
              ...artistPool.slice(rotationOffset % artistPool.length),
              ...artistPool.slice(0, rotationOffset % artistPool.length),
            ].slice(0, 3)
          : artistPool;
      for (const topArtist of selectedTopArtists) {
        const artistId = resolveProviderArtistId(
          provider.id,
          topArtist.spotifyUri,
          topArtist.name,
        );
        if (artistId) {
          try {
            const tracks = await provider.fetchArtistTopTracks(artistId);
            for (const trackRef of (tracks ?? []).slice(0, 4)) {
              candidates.push({
                track: trackRefToTrack(trackRef),
                source: 'topTracks',
              });
            }
          } catch {
            void 0;
          }
        }
      }
    }

    if (provider.search) {
      const searchQueries: string[] = [];

      for (const genreScore of topGenres.slice(0, 2)) {
        searchQueries.push(`${genreScore.genre} mix`);
      }

      const latestArtist =
        contextTracks[contextTracks.length - 1]?.artists?.[0]?.name;
      if (latestArtist) {
        searchQueries.push(`${latestArtist} radio`);
      }

      for (const seedTrack of seedTracks.slice(0, 2)) {
        searchQueries.push(
          `${seedTrack.title} ${seedTrack.artists?.[0]?.name ?? ''}`.trim(),
        );
      }

      if (searchQueries.length === 0) {
        for (const topArtist of topArtists.slice(0, 2)) {
          searchQueries.push(`${topArtist.name} radio`);
        }
        const playlists = Array.from(
          usePlaylistStore.getState().playlists.values(),
        );
        for (const playlist of playlists.slice(0, 2)) {
          if (playlist.name) {
            searchQueries.push(playlist.name);
          }
        }
        const favArtists = useFavoritesStore.getState().artists;
        for (const favArtist of favArtists.slice(0, 2)) {
          if (favArtist.ref?.name) {
            searchQueries.push(`${favArtist.ref.name} mix`);
          }
        }
      }

      if (searchQueries.length === 0) {
        searchQueries.push('Pop Hits', 'Trending Music');
      }

      for (const query of searchQueries.slice(0, 4)) {
        try {
          const searchResult = await provider.search({
            query,
            types: ['tracks'],
            limit: 6,
          });
          if (searchResult.tracks && Array.isArray(searchResult.tracks)) {
            for (const trackItem of searchResult.tracks) {
              candidates.push({ track: trackItem, source: 'search' });
            }
          }
        } catch {
          void 0;
        }
      }
    }

    const knownTitleToArtist = new Map<string, string>();
    for (const refTrack of [...contextTracks, ...seedTracks]) {
      const cleanRefTitle = getCleanTitleOnly(refTrack.title);
      const refArtist = normalizeDiscoveryText(
        refTrack.artists?.[0]?.name ?? '',
      );
      if (cleanRefTitle.length >= 3 && refArtist) {
        knownTitleToArtist.set(cleanRefTitle, refArtist);
      }
    }

    const filteredBase = candidates.filter(({ track }) => {
      if (isAmateurOrCoverTrack(track)) {
        return false;
      }
      if (
        isTrackInSet(track, sessionTrackIds) ||
        isTrackInSet(track, existingQueueIds)
      ) {
        return false;
      }
      const cleanCandidateTitle = getCleanTitleOnly(track.title);
      const knownOriginalArtist =
        cleanCandidateTitle.length >= 3
          ? knownTitleToArtist.get(cleanCandidateTitle)
          : undefined;
      if (knownOriginalArtist) {
        const candidateArtist = normalizeDiscoveryText(
          track.artists?.[0]?.name ?? '',
        );
        if (candidateArtist && candidateArtist !== knownOriginalArtist) {
          return false;
        }
      }
      if (isTrackBlacklistedByList(track, blacklist)) {
        return false;
      }
      return true;
    });

    const filteredFresh = filteredBase.filter(
      ({ track }) => !isTrackInRecentSet(track, recentlyPlayedSet),
    );
    const filtered = filteredFresh.length > 0 ? filteredFresh : filteredBase;

    const variety =
      (useSettingsStore
        .getState()
        .getValue('core.playback.discoveryVariety') as number) ?? 0.5;

    const ranked = personalizationEngine.scoreAndRankTracks(
      filtered,
      topArtists,
      listens,
      blacklist,
      variety,
      rotationOffset,
    );

    const chosen = ranked.slice(0, limit);
    if (recordInSession) {
      for (const trackItem of chosen) {
        registerTrackInSet(trackItem, sessionTrackIds);
        registerTrackInSet(trackItem, existingQueueIds);
      }
    }

    return chosen;
  } catch {
    return [];
  }
};

export const ensureUpcomingTracks = async (
  urgent = false,
): Promise<Track[]> => {
  const isEnabled = useSettingsStore
    .getState()
    .getValue('core.playback.discovery');
  if (!isEnabled) {
    return [];
  }

  const { items, currentIndex } = useQueueStore.getState();
  if (items.length === 0) {
    return [];
  }

  const remainingAhead = items.length - 1 - currentIndex;
  if (!urgent && remainingAhead > 1) {
    return [];
  }

  if (isFetching && activeFetchPromise) {
    return activeFetchPromise;
  }

  isFetching = true;
  activeFetchPromise = (async () => {
    try {
      for (const queueItem of items) {
        registerTrackInSet(queueItem.track, sessionTrackIds);
      }

      const variety =
        (useSettingsStore
          .getState()
          .getValue('core.playback.discoveryVariety') as number) ?? 0.5;

      const playedItems = items.slice(0, currentIndex + 1);
      const rawContextTracks: Track[] = playedItems
        .slice(-CONTEXT_SIZE)
        .map((item) => item.track);
      const unskippedContextTracks = rawContextTracks.filter((trackItem) => {
        const primaryArtist = trackItem.artists?.[0]?.name ?? '';
        return !personalizationEngine.isArtistSkippedInSession(primaryArtist);
      });
      const contextTracks =
        unskippedContextTracks.length > 0
          ? unskippedContextTracks
          : rawContextTracks;

      const activeDiscoveryId = providersHost.getActive('discovery');
      const hasActiveDiscovery = Boolean(
        activeDiscoveryId && providersHost.get(activeDiscoveryId, 'discovery'),
      );

      const existingQueueIds = new Set<string>();
      for (const queueItem of items) {
        registerTrackInSet(queueItem.track, existingQueueIds);
      }

      let recommended: Track[] = [];
      let discoveryProviderFailed = false;

      if (hasActiveDiscovery) {
        try {
          const rawRecommendations = await discoveryHost.getRecommendations(
            contextTracks,
            {
              variety,
              limit: RECOMMENDATION_LIMIT,
            },
          );
          const [topArtists, listens, blacklist] = await Promise.all([
            personalizationEngine.getTopArtists(),
            personalizationEngine.getListenRecords(),
            personalizationEngine.getBlacklist(),
          ]);
          const recentlyPlayedSet = buildRecentlyPlayedSet(listens, Date.now());

          const filteredRawBase = rawRecommendations.filter((trackItem) => {
            if (isAmateurOrCoverTrack(trackItem)) {
              return false;
            }
            if (
              isTrackInSet(trackItem, sessionTrackIds) ||
              isTrackInSet(trackItem, existingQueueIds)
            ) {
              return false;
            }
            if (isTrackBlacklistedByList(trackItem, blacklist)) {
              return false;
            }
            return true;
          });
          const filteredRawFresh = filteredRawBase.filter(
            (trackItem) => !isTrackInRecentSet(trackItem, recentlyPlayedSet),
          );
          const filteredRaw =
            filteredRawFresh.length > 0 ? filteredRawFresh : filteredRawBase;

          if (filteredRaw.length > 0 && topArtists.length > 0) {
            const personalizedTracks = await getIntelligentAutoplayTracks(
              contextTracks,
              existingQueueIds,
              RECOMMENDATION_LIMIT,
              false,
            );
            const combinedCandidates: TaggedCandidate[] = [
              ...personalizedTracks.map((track) => ({
                track,
                source: 'topTracks' as const,
              })),
              ...filteredRaw.map((track) => ({
                track,
                source: 'radio' as const,
              })),
            ];
            recommended = personalizationEngine
              .scoreAndRankTracks(
                combinedCandidates,
                topArtists,
                listens,
                blacklist,
                variety,
              )
              .slice(0, RECOMMENDATION_LIMIT);
          } else {
            recommended = filteredRaw.slice(0, RECOMMENDATION_LIMIT);
          }

          for (const trackItem of recommended) {
            registerTrackInSet(trackItem, sessionTrackIds);
            registerTrackInSet(trackItem, existingQueueIds);
          }
        } catch (error) {
          discoveryProviderFailed = true;
          reportError('discovery', {
            userMessage: i18n.t('discovery:recommendationError'),
            error,
          });
        }
      }

      if (
        recommended.length === 0 &&
        contextTracks.length > 0 &&
        !discoveryProviderFailed
      ) {
        recommended = await getIntelligentAutoplayTracks(
          contextTracks,
          existingQueueIds,
          RECOMMENDATION_LIMIT,
        );
      }

      if (recommended.length > 0) {
        useQueueStore.getState().addToQueue(recommended);
      }

      return recommended;
    } finally {
      isFetching = false;
      activeFetchPromise = null;
    }
  })();

  return activeFetchPromise;
};

export const initDiscoveryService = () => {
  const triggerUpcomingCheck = () => {
    const { items, currentIndex } = useQueueStore.getState();
    if (items.length === 0) {
      return;
    }
    const remainingAhead = items.length - 1 - currentIndex;
    if (remainingAhead <= 1) {
      void ensureUpcomingTracks();
    }
  };

  const unsubTrackStarted = eventBus.on('trackStarted', async () => {
    triggerUpcomingCheck();
  });

  const unsubTrackFinished = eventBus.on('trackFinished', async () => {
    triggerUpcomingCheck();
  });

  const unsubQueue = useQueueStore.subscribe((state, previousState) => {
    if (
      state.currentIndex !== previousState.currentIndex ||
      state.items.length !== previousState.items.length
    ) {
      triggerUpcomingCheck();
    }
  });

  return () => {
    unsubTrackStarted();
    unsubTrackFinished();
    unsubQueue();
    sessionTrackIds.clear();
  };
};
