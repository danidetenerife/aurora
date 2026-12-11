import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  ListPlus,
  Play,
  RotateCw,
  SlidersHorizontal,
} from 'lucide-react';
import { FC, useEffect, useMemo, useState } from 'react';

import { useTranslation } from '@aurora/i18n';
import type { Track, TrackRef } from '@aurora/model';
import type { MetadataProvider } from '@aurora/plugin-sdk';
import { Button } from '@aurora/ui';

import { MobileTrackPages } from '../../../components/MobileTrackPages';
import { useBlacklist } from '../../../hooks/useBlacklist';
import { useProviders } from '../../../hooks/useProviders';
import { useQueueActions } from '../../../hooks/useQueueActions';
import { discoveryHost } from '../../../services/discoveryHost';
import {
  isTrackBlacklistedByList,
  normalizeTrackSignature,
  personalizationEngine,
  type ArtistScore,
  type GenreScore,
} from '../../../services/personalizationEngine';
import { providersHost } from '../../../services/providersHost';
import { isCapacitorEnvironment } from '../../../services/universalStore';
import { useSettingsStore } from '../../../stores/settingsStore';
import { TrackGridSkeleton } from './DashboardSkeleton';
import { DashboardTrackGrid } from './DashboardTrackGrid';

type TaggedCandidate = {
  track: Track;
  source: 'topTracks' | 'related' | 'radio' | 'search';
};

type CachedMixPayload = {
  tracks: Track[];
  genres: GenreScore[];
  savedAt: number;
  providerId: string | null;
  excludeFavorites: boolean;
};

type PersonalizedMixWidgetProps = {
  externalRefreshNonce?: number;
  onTracksReady?: (tracks: Track[]) => void;
  onGenresReady?: (genres: GenreScore[]) => void;
  onExcludeFavoritesChange?: (exclude: boolean) => void;
  onFetchingChange?: (fetching: boolean) => void;
};

const PERSONALIZED_MIX_QUERY_KEY = ['dashboard', 'personalized-mix-v2'];
const MIX_CACHE_STORAGE_KEY = 'aurora_personalized_mix_cache_v3';
const MIX_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const SOURCE_TIMEOUT_MS = 6_000;
const RECENT_MIX_EXCLUSION_MS = 12 * 60 * 60 * 1000;

const withTimeout = <T,>(promise: Promise<T>, fallback: T): Promise<T> =>
  new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(fallback), SOURCE_TIMEOUT_MS);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(fallback);
      },
    );
  });

const readCachedMix = (
  providerId: string | null,
  excludeFavorites: boolean,
): CachedMixPayload | null => {
  if (process.env.NODE_ENV === 'test' || typeof localStorage === 'undefined') {
    return null;
  }
  try {
    const raw = localStorage.getItem(MIX_CACHE_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as CachedMixPayload;
    if (
      !parsed ||
      !Array.isArray(parsed.tracks) ||
      parsed.tracks.length === 0 ||
      parsed.providerId !== providerId ||
      parsed.excludeFavorites !== excludeFavorites ||
      Date.now() - parsed.savedAt > MIX_CACHE_TTL_MS
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

const writeCachedMix = (payload: CachedMixPayload): void => {
  if (process.env.NODE_ENV === 'test' || typeof localStorage === 'undefined') {
    return;
  }
  try {
    localStorage.setItem(
      MIX_CACHE_STORAGE_KEY,
      JSON.stringify({
        ...payload,
        tracks: payload.tracks.slice(0, 40),
      }),
    );
  } catch {
    void 0;
  }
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

const selectArtistsForMix = (
  artists: ArtistScore[],
  limit: number,
  seed: number,
): ArtistScore[] => {
  if (artists.length <= limit) {
    return artists;
  }
  const pool = artists.slice(0, Math.min(artists.length, 24));
  const picked: ArtistScore[] = [];
  const offset = seed > 0 ? seed : Math.floor(Date.now() / (1000 * 60 * 5));

  const anchorIndex = offset % Math.min(4, pool.length);
  if (pool[anchorIndex]) {
    picked.push(pool[anchorIndex]);
  }

  for (let index = 0; index < pool.length && picked.length < limit; index++) {
    const candidate = pool[(index + offset) % pool.length];
    if (candidate && !picked.includes(candidate)) {
      picked.push(candidate);
    }
  }

  return picked;
};

const resolveProviderArtistId = (
  providerId: string,
  candidateId: string | undefined,
  artistName: string,
): string | undefined => {
  if (providerId.includes('youtube')) {
    if (
      candidateId &&
      (candidateId.startsWith('UC') || candidateId.startsWith('FEmusic_'))
    ) {
      return candidateId;
    }
    return artistName.trim() || undefined;
  }
  return candidateId || undefined;
};

const fetchTopTracksForArtists = async (
  provider: MetadataProvider,
  artists: ArtistScore[],
  limit: number,
  seed = 0,
): Promise<TaggedCandidate[]> => {
  if (!provider.fetchArtistTopTracks) {
    return [];
  }
  const selectedArtists = selectArtistsForMix(artists, limit, seed);
  const fetchTopTracks = provider.fetchArtistTopTracks.bind(provider);

  const results = await Promise.allSettled(
    selectedArtists.map(async (artist) => {
      const artistId = resolveProviderArtistId(
        provider.id,
        artist.spotifyUri,
        artist.name,
      );
      if (!artistId) {
        return [];
      }
      const topTracks = await fetchTopTracks(artistId);
      const windowPool = topTracks.slice(0, 10);
      const sliceOffset =
        seed > 0 && windowPool.length > 5 ? seed % windowPool.length : 0;
      const rotatedPool =
        sliceOffset > 0
          ? [
              ...windowPool.slice(sliceOffset),
              ...windowPool.slice(0, sliceOffset),
            ]
          : windowPool;
      return rotatedPool.slice(0, 5).map((trackRef) => ({
        track: trackRefToTrack(trackRef),
        source: 'topTracks' as const,
      }));
    }),
  );

  return results.flatMap((result) =>
    result.status === 'fulfilled' ? result.value : [],
  );
};

const fetchRelatedArtistTracks = async (
  provider: MetadataProvider,
  artists: ArtistScore[],
  limit: number,
  seed = 0,
): Promise<TaggedCandidate[]> => {
  if (!provider.fetchArtistRelatedArtists || !provider.fetchArtistTopTracks) {
    return [];
  }
  const selectedArtists = selectArtistsForMix(artists, limit, seed);
  const seenArtistUris = new Set<string>(
    artists
      .map((artist) =>
        resolveProviderArtistId(provider.id, artist.spotifyUri, artist.name),
      )
      .filter((uri): uri is string => Boolean(uri)),
  );
  const fetchRelated = provider.fetchArtistRelatedArtists.bind(provider);
  const fetchTopTracks = provider.fetchArtistTopTracks.bind(provider);

  const relatedLists = await Promise.allSettled(
    selectedArtists.map(async (artist) => {
      const artistId = resolveProviderArtistId(
        provider.id,
        artist.spotifyUri,
        artist.name,
      );
      if (!artistId) {
        return [];
      }
      return fetchRelated(artistId);
    }),
  );

  const relatedUrisToFetch: string[] = [];
  for (const listResult of relatedLists) {
    if (listResult.status !== 'fulfilled') {
      continue;
    }
    for (const relatedArtist of listResult.value.slice(0, 3)) {
      const relatedUri = resolveProviderArtistId(
        provider.id,
        relatedArtist.source?.id,
        relatedArtist.name,
      );
      if (relatedUri && !seenArtistUris.has(relatedUri)) {
        seenArtistUris.add(relatedUri);
        relatedUrisToFetch.push(relatedUri);
      }
    }
  }

  const trackResults = await Promise.allSettled(
    relatedUrisToFetch.slice(0, 10).map(async (relatedUri) => {
      const topTracks = await fetchTopTracks(relatedUri);
      return topTracks.slice(0, 3).map((trackRef) => ({
        track: trackRefToTrack(trackRef),
        source: 'related' as const,
      }));
    }),
  );

  return trackResults.flatMap((result) =>
    result.status === 'fulfilled' ? result.value : [],
  );
};

const rotateArrayBySeed = <T,>(items: T[], seed: number): T[] => {
  if (seed <= 0 || items.length <= 1) {
    return items;
  }
  const offset = seed % items.length;
  return [...items.slice(offset), ...items.slice(0, offset)];
};

const fetchRadioRecommendations = async (
  seedTracks: Track[],
  variety = 0.65,
  seed = 0,
): Promise<TaggedCandidate[]> => {
  try {
    const activeDiscoveryId = providersHost.getActive('discovery');
    if (!activeDiscoveryId) {
      return [];
    }

    const rotatedSeeds = rotateArrayBySeed(seedTracks, seed);
    const recommendations = await discoveryHost.getRecommendations(
      rotatedSeeds.slice(0, 4),
      { variety, limit: 24 },
    );

    return recommendations.map((track) => ({
      track,
      source: 'radio' as const,
    }));
  } catch {
    return [];
  }
};

const fetchSearchFallback = async (
  provider: MetadataProvider | undefined,
  topArtists: ArtistScore[],
  topGenres: GenreScore[],
  seedTracks: Track[] = [],
  seed = 0,
): Promise<TaggedCandidate[]> => {
  if (!provider) {
    return [];
  }
  const defaultSeeds = [
    'Pop Hits',
    'Rock Classics',
    'Reggaeton Mix',
    'Electronic Music',
    'Top Exitos',
    'Indie Espanol',
  ];
  const rotatedArtists = rotateArrayBySeed(topArtists.slice(0, 14), seed);
  const rotatedGenres = rotateArrayBySeed(topGenres, seed);
  const rotatedSeedTracks = rotateArrayBySeed(seedTracks, seed);

  const unlinkedArtists = topArtists
    .slice(4, 14)
    .filter((artist) => !artist.spotifyUri)
    .slice(0, 3)
    .map((artist) => artist.name);

  const seedTrackQueries =
    rotatedArtists.length === 0 && rotatedGenres.length === 0
      ? rotatedSeedTracks
          .slice(0, 3)
          .map((track) =>
            `${track.artists?.[0]?.name ?? ''} ${track.title}`.trim(),
          )
          .filter((query) => query.length > 0)
      : [];

  const learnedQueries = Array.from(
    new Set([
      ...rotatedArtists.slice(0, 4).map((artist) => artist.name),
      ...unlinkedArtists,
      ...rotatedGenres
        .slice(0, 3)
        .map((genreScore) => `${genreScore.genre} mix`),
      ...seedTrackQueries,
    ]),
  ).filter((query) => query.trim().length > 0);

  const queries: string[] = (
    learnedQueries.length > 0 ? learnedQueries : defaultSeeds
  ).slice(0, 5);

  const settled = await Promise.allSettled(
    queries.map(async (query): Promise<TaggedCandidate[]> => {
      if (provider.search) {
        const results = await provider.search({
          query,
          types: ['tracks'],
        });
        if (results.tracks && Array.isArray(results.tracks)) {
          return results.tracks.slice(0, 8).map((track) => ({
            track,
            source: 'search' as const,
          }));
        }
      } else if (provider.searchTracks) {
        const tracks = await provider.searchTracks({ query, limit: 8 });
        if (Array.isArray(tracks)) {
          return tracks.slice(0, 8).map((track) => ({
            track,
            source: 'search' as const,
          }));
        }
      }
      return [];
    }),
  );

  return settled.flatMap((result) =>
    result.status === 'fulfilled' ? result.value : [],
  );
};

export const PersonalizedMixWidget: FC<PersonalizedMixWidgetProps> = ({
  externalRefreshNonce = 0,
  onTracksReady,
  onGenresReady,
  onExcludeFavoritesChange,
  onFetchingChange,
}) => {
  const { t } = useTranslation('dashboard');
  const queryClient = useQueryClient();
  const queueActions = useQueueActions();
  const [excludeFavorites, setExcludeFavorites] = useState(true);
  const [viewMode, setViewMode] = useState<'cards' | 'list'>('cards');
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [sessionMountSeed] = useState(() =>
    process.env.NODE_ENV === 'test'
      ? 0
      : Math.floor(Date.now() / (1000 * 60 * 5)),
  );
  const combinedNonce = refreshNonce + externalRefreshNonce;
  const effectiveSeed = combinedNonce > 0 ? combinedNonce : sessionMountSeed;
  const blacklistState = useBlacklist();
  const discoveryVariety = useSettingsStore(
    (state) =>
      (state.getValue('core.playback.discoveryVariety') as number) ?? 0.65,
  );
  const metadataProviders = useProviders('metadata') as MetadataProvider[];
  const discoveryProviders = useProviders('discovery');
  const activeProviderId =
    providersHost.getActive('metadata') ?? metadataProviders[0]?.id ?? null;
  const activeDiscoveryId =
    providersHost.getActive('discovery') ?? discoveryProviders[0]?.id ?? null;
  const metadataProvider =
    metadataProviders.find((provider) => provider.id === activeProviderId) ??
    metadataProviders[0];

  const initialCache = useMemo(
    () => readCachedMix(activeProviderId, excludeFavorites),
    [activeProviderId, excludeFavorites],
  );
  const [visibleTracks, setVisibleTracks] = useState<Track[] | undefined>(
    () => initialCache?.tracks,
  );
  const [topGenres, setTopGenres] = useState<GenreScore[]>(
    () => initialCache?.genres ?? [],
  );

  useEffect(
    () =>
      personalizationEngine.subscribe(() => {
        void Promise.resolve(personalizationEngine.getBlacklist?.()).then(
          (blacklist) => {
            if (blacklist) {
              setVisibleTracks((previousTracks) =>
                previousTracks
                  ? previousTracks.filter(
                      (track) => !isTrackBlacklistedByList(track, blacklist),
                    )
                  : previousTracks,
              );
              queryClient.setQueriesData<Track[]>(
                { queryKey: PERSONALIZED_MIX_QUERY_KEY },
                (cachedTracks) =>
                  cachedTracks
                    ? cachedTracks.filter(
                        (track) => !isTrackBlacklistedByList(track, blacklist),
                      )
                    : cachedTracks,
              );
            }
          },
        );
        void queryClient.invalidateQueries({
          queryKey: PERSONALIZED_MIX_QUERY_KEY,
          refetchType: 'none',
        });
      }),
    [queryClient],
  );

  const {
    data: tracks,
    isLoading,
    isFetching,
  } = useQuery<Track[]>({
    queryKey: [
      ...PERSONALIZED_MIX_QUERY_KEY,
      activeProviderId,
      activeDiscoveryId,
      discoveryVariety,
      excludeFavorites,
      effectiveSeed,
    ],
    enabled: metadataProviders.length > 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const [topArtists, seedTracks, listens, blacklist] = await Promise.all([
        personalizationEngine.getTopArtists(),
        personalizationEngine.getSeedTracks(8, effectiveSeed),
        personalizationEngine.getListenRecords(),
        personalizationEngine.getBlacklist(),
      ]);
      const fetchedGenres = await personalizationEngine.getTopGenres(
        5,
        topArtists,
      );
      setTopGenres(fetchedGenres);

      const hasArtistCapabilities =
        metadataProvider?.fetchArtistTopTracks &&
        metadataProvider?.fetchArtistRelatedArtists;

      const eligibleArtists = topArtists.filter((artist) =>
        Boolean(
          resolveProviderArtistId(
            metadataProvider?.id ?? '',
            artist.spotifyUri,
            artist.name,
          ),
        ),
      );

      const primarySources = await Promise.all([
        seedTracks.length > 0
          ? withTimeout(
              fetchRadioRecommendations(
                seedTracks,
                Math.max(0.5, discoveryVariety),
                effectiveSeed,
              ),
              [],
            )
          : Promise.resolve([]),

        hasArtistCapabilities && eligibleArtists.length > 0
          ? withTimeout(
              fetchRelatedArtistTracks(
                metadataProvider,
                eligibleArtists,
                5,
                effectiveSeed,
              ),
              [],
            )
          : Promise.resolve([]),

        hasArtistCapabilities && eligibleArtists.length > 0
          ? withTimeout(
              fetchTopTracksForArtists(
                metadataProvider,
                eligibleArtists,
                6,
                effectiveSeed,
              ),
              [],
            )
          : Promise.resolve([]),
      ]);

      let allCandidates: TaggedCandidate[] = primarySources.flat();

      if (allCandidates.length < 18) {
        const searchCandidates = await withTimeout(
          fetchSearchFallback(
            metadataProvider,
            topArtists,
            fetchedGenres,
            seedTracks,
            effectiveSeed,
          ),
          [],
        );
        allCandidates = [...allCandidates, ...searchCandidates];
      }

      if (allCandidates.length < 8 && metadataProviders.length > 1) {
        for (const altProvider of metadataProviders) {
          if (altProvider.id !== metadataProvider?.id) {
            const altArtists = topArtists.filter((artist) =>
              Boolean(
                resolveProviderArtistId(
                  altProvider.id,
                  artist.spotifyUri,
                  artist.name,
                ),
              ),
            );
            const [altRelated, altSearch] = await Promise.all([
              altProvider.fetchArtistRelatedArtists &&
              altProvider.fetchArtistTopTracks &&
              altArtists.length > 0
                ? withTimeout(
                    fetchRelatedArtistTracks(
                      altProvider,
                      altArtists,
                      4,
                      effectiveSeed,
                    ),
                    [],
                  )
                : Promise.resolve([]),
              withTimeout(
                fetchSearchFallback(
                  altProvider,
                  topArtists,
                  fetchedGenres,
                  seedTracks,
                  effectiveSeed,
                ),
                [],
              ),
            ]);
            const combinedFallback = [...altRelated, ...altSearch];
            if (combinedFallback.length > 0) {
              allCandidates = [...allCandidates, ...combinedFallback];
              break;
            }
          }
        }
      }

      if (allCandidates.length === 0) {
        return [];
      }

      const now = Date.now();
      const recentSignatures = new Set<string>();
      for (const listenRecord of listens) {
        if (
          listenRecord.lastPlayedAt > 0 &&
          now - listenRecord.lastPlayedAt < RECENT_MIX_EXCLUSION_MS
        ) {
          if (listenRecord.trackId) {
            recentSignatures.add(listenRecord.trackId.toLowerCase().trim());
          }
          const signature = normalizeTrackSignature({
            title: listenRecord.title,
            artists: [{ name: listenRecord.artist }],
          });
          if (signature) {
            recentSignatures.add(signature);
          }
        }
      }

      const nonRecentCandidates = allCandidates.filter(({ track }) => {
        const trackId = track.source?.id?.toLowerCase().trim();
        if (trackId && recentSignatures.has(trackId)) {
          return false;
        }
        const signature = normalizeTrackSignature(track);
        return !(signature && recentSignatures.has(signature));
      });

      const poolToRank =
        nonRecentCandidates.length >= 12 ? nonRecentCandidates : allCandidates;

      const ranked = personalizationEngine.scoreAndRankTracks(
        poolToRank,
        topArtists,
        listens,
        blacklist,
        Math.max(0.45, discoveryVariety),
        effectiveSeed,
        { excludeFavorites },
      );

      writeCachedMix({
        tracks: ranked,
        genres: fetchedGenres,
        savedAt: Date.now(),
        providerId: activeProviderId,
        excludeFavorites,
      });

      return ranked;
    },
  });

  const renderedTracks = useMemo(
    () =>
      visibleTracks?.filter(
        (track) => !isTrackBlacklistedByList(track, blacklistState),
      ),
    [visibleTracks, blacklistState],
  );

  const [page, setPage] = useState(0);
  const pageSize = 10;
  const totalPages = Math.max(
    1,
    Math.ceil((renderedTracks?.length ?? 0) / pageSize),
  );

  const paginatedTracks = useMemo(() => {
    if (!renderedTracks) {
      return [];
    }
    return renderedTracks.slice(page * pageSize, (page + 1) * pageSize);
  }, [renderedTracks, page]);

  useEffect(() => {
    if (tracks !== undefined && !isFetching) {
      setVisibleTracks(tracks);
    }
  }, [tracks, isFetching]);

  useEffect(() => {
    onFetchingChange?.(isFetching);
  }, [isFetching, onFetchingChange]);

  useEffect(() => {
    if (renderedTracks && renderedTracks.length > 0) {
      onTracksReady?.(renderedTracks);
    }
  }, [renderedTracks, onTracksReady]);

  useEffect(() => {
    if (topGenres.length > 0) {
      onGenresReady?.(topGenres);
    }
  }, [topGenres, onGenresReady]);

  useEffect(() => {
    onExcludeFavoritesChange?.(excludeFavorites);
  }, [excludeFavorites, onExcludeFavoritesChange]);

  useEffect(() => {
    const cached = readCachedMix(activeProviderId, excludeFavorites);
    setVisibleTracks(cached?.tracks);
    setPage(0);
  }, [activeProviderId, activeDiscoveryId, excludeFavorites]);

  const handleRefresh = () => {
    setPage(0);
    setRefreshNonce((previousNonce) => previousNonce + 1);
  };

  const hasNoTracks =
    renderedTracks !== undefined &&
    renderedTracks.length === 0 &&
    !isLoading &&
    !isFetching;

  return (
    <section
      data-testid="dashboard-personalized-mix"
      className="aurora-reveal flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="font-heading text-foreground text-xl leading-7 font-semibold tracking-tight select-none sm:text-2xl sm:leading-8">
            {t('personalizedMix.title', 'Recomendado para ti')}
          </h2>

          <Button
            variant="ghost"
            size="icon"
            data-testid="refresh-recommendations-button"
            className="text-foreground-secondary hover:bg-background-tertiary hover:text-foreground h-8 w-8 rounded-full border border-white/[0.08] bg-white/[0.04] transition-colors duration-200 active:scale-[0.96]"
            aria-label={t('refresh')}
            title={t('refresh')}
            disabled={isFetching}
            onClick={() => void handleRefresh()}
          >
            <RotateCw
              className={`size-3.5 ${isFetching ? 'animate-spin' : ''}`}
            />
          </Button>

          {!isCapacitorEnvironment() && (
            <button
              type="button"
              data-testid="exclude-favorites-toggle"
              aria-pressed={excludeFavorites}
              onClick={() => setExcludeFavorites((previous) => !previous)}
              className={`focus-visible:outline-primary inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.97] ${
                excludeFavorites
                  ? 'border-primary/40 bg-primary/12 text-primary'
                  : 'text-foreground-secondary hover:text-foreground border-white/[0.08] bg-white/[0.04]'
              }`}
            >
              <SlidersHorizontal className="size-3.5" aria-hidden="true" />
              <span>
                {excludeFavorites
                  ? t('personalizedMix.excludeFavorites', 'Sin favoritas')
                  : t('personalizedMix.includeFavorites', 'Incluir favoritas')}
              </span>
            </button>
          )}

          {!isCapacitorEnvironment() && totalPages > 1 && (
            <div className="text-foreground-secondary flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-xs font-medium">
              <Button
                variant="text"
                size="icon"
                data-testid="recommendations-prev-page"
                className="text-foreground-secondary hover:text-foreground h-6 w-6 rounded-full disabled:opacity-30"
                disabled={page === 0}
                onClick={() =>
                  setPage((previousPage) => Math.max(0, previousPage - 1))
                }
              >
                <ChevronLeft className="size-3.5" />
              </Button>
              <span className="text-foreground min-w-[2.75rem] text-center text-xs tabular-nums">
                {page + 1} / {totalPages}
              </span>
              <Button
                variant="text"
                size="icon"
                data-testid="recommendations-next-page"
                className="text-foreground-secondary hover:text-foreground h-6 w-6 rounded-full disabled:opacity-30"
                disabled={page >= totalPages - 1}
                onClick={() =>
                  setPage((previousPage) =>
                    Math.min(totalPages - 1, previousPage + 1),
                  )
                }
              >
                <ChevronRight className="size-3.5" />
              </Button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isCapacitorEnvironment() && (
            <div
              role="group"
              aria-label="Modo de vista"
              className="flex items-center rounded-full border border-white/[0.08] bg-white/[0.04] p-0.5"
            >
              <button
                type="button"
                aria-label="Vista en tarjetas"
                aria-pressed={viewMode === 'cards'}
                onClick={() => setViewMode('cards')}
                className={`flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors ${
                  viewMode === 'cards'
                    ? 'text-foreground bg-white/[0.14]'
                    : 'text-foreground-secondary hover:text-foreground'
                }`}
              >
                <LayoutGrid className="size-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Vista en lista"
                aria-pressed={viewMode === 'list'}
                onClick={() => setViewMode('list')}
                className={`flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors ${
                  viewMode === 'list'
                    ? 'text-foreground bg-white/[0.14]'
                    : 'text-foreground-secondary hover:text-foreground'
                }`}
              >
                <List className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {!isCapacitorEnvironment() &&
            renderedTracks &&
            renderedTracks.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => queueActions.playTracks(renderedTracks, 0)}
                  className="bg-primary text-primary-foreground focus-visible:outline-primary inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs leading-4 font-semibold transition-[transform,filter] duration-200 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.97]"
                >
                  <Play className="size-3 fill-current" aria-hidden="true" />
                  <span>{t('personalizedMix.playMix', 'Reproducir mix')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => queueActions.addToQueue(renderedTracks)}
                  aria-label="Añadir mix a la cola"
                  className="text-foreground-secondary hover:bg-background-tertiary hover:text-foreground focus-visible:outline-primary inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
                >
                  <ListPlus className="size-4" aria-hidden="true" />
                </button>
              </>
            )}

          {topGenres.slice(0, 3).map((genreScore) => (
            <span
              key={genreScore.genre}
              className="text-foreground-secondary rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-0.5 text-xs leading-4 font-medium capitalize"
            >
              {genreScore.genre}
            </span>
          ))}
          <span className="text-foreground-secondary rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-xs leading-4 font-medium">
            {t('personalizedMix.badge')}
          </span>
        </div>
      </div>

      {!isCapacitorEnvironment() && (
        <p className="text-foreground-secondary max-w-[680px] px-1 text-sm leading-5 font-normal">
          {t('personalizedMix.description')}
        </p>
      )}

      {renderedTracks === undefined && (isLoading || isFetching) ? (
        <div data-testid="dashboard-personalized-loader">
          <TrackGridSkeleton
            count={isCapacitorEnvironment() ? 5 : 10}
            variant={viewMode}
          />
        </div>
      ) : hasNoTracks ? (
        <div
          data-testid="dashboard-personalized-empty"
          className="bg-card/85 flex flex-col items-start justify-between gap-4 rounded-2xl border border-white/[0.08] p-6 sm:flex-row sm:items-center"
        >
          <div className="flex max-w-[540px] flex-col gap-1">
            <p className="text-foreground text-sm leading-5 font-semibold">
              {t(
                'personalizedMix.emptyTitle',
                'No se pudieron cargar recomendaciones ahora mismo',
              )}
            </p>
            <p className="text-foreground-secondary text-sm leading-5 font-normal">
              {t(
                'personalizedMix.emptyDescription',
                'Comprueba la conexión o vuelve a intentarlo para generar un mix nuevo.',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleRefresh()}
            className="text-foreground hover:bg-background-tertiary focus-visible:outline-primary inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.06] px-4 py-2 text-sm leading-5 font-semibold whitespace-nowrap transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.97]"
          >
            <RotateCw className="size-4" aria-hidden="true" />
            <span>{t('personalizedMix.retry', 'Reintentar')}</span>
          </button>
        </div>
      ) : isCapacitorEnvironment() ? (
        <MobileTrackPages
          tracks={renderedTracks ?? []}
          pageSize={10}
          variant="queue"
        />
      ) : (
        <DashboardTrackGrid
          tracks={paginatedTracks}
          playbackTracks={renderedTracks ?? []}
          showFreshTag
          layout={viewMode}
        />
      )}
    </section>
  );
};
