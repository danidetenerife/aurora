import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  RotateCw,
  SparklesIcon,
} from 'lucide-react';
import { FC, useEffect, useMemo, useState } from 'react';

import { useTranslation } from '@aurora/i18n';
import type { Track, TrackRef } from '@aurora/model';
import type { MetadataProvider } from '@aurora/plugin-sdk';
import { Badge, Button, Loader } from '@aurora/ui';

import { ConnectedTrackTable } from '../../../components/ConnectedTrackTable';
import { MobileTrackPages } from '../../../components/MobileTrackPages';
import { useBlacklist } from '../../../hooks/useBlacklist';
import { useProviders } from '../../../hooks/useProviders';
import { discoveryHost } from '../../../services/discoveryHost';
import {
  isTrackBlacklistedByList,
  personalizationEngine,
  type ArtistScore,
  type GenreScore,
} from '../../../services/personalizationEngine';
import { providersHost } from '../../../services/providersHost';
import { isCapacitorEnvironment } from '../../../services/universalStore';
import { useSettingsStore } from '../../../stores/settingsStore';

type TaggedCandidate = {
  track: Track;
  source: 'topTracks' | 'related' | 'radio' | 'search';
};

const PERSONALIZED_MIX_QUERY_KEY = ['dashboard', 'personalized-mix-v2'];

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
  const anchorCount = Math.min(2, Math.ceil(limit * 0.25));
  const anchors = artists.slice(0, anchorCount);
  const pool = artists.slice(anchorCount, Math.min(artists.length, 25));
  const picked: ArtistScore[] = [...anchors];
  const offset = seed > 0 ? seed : Math.floor(Date.now() / (1000 * 60 * 5));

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
        seed > 0 && windowPool.length > 6 ? seed % windowPool.length : 0;
      const rotatedPool =
        sliceOffset > 0
          ? [
              ...windowPool.slice(sliceOffset),
              ...windowPool.slice(0, sliceOffset),
            ]
          : windowPool;
      return rotatedPool.slice(0, 6).map((trackRef) => ({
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
    relatedUrisToFetch.slice(0, 12).map(async (relatedUri) => {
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
  variety = 0.6,
  seed = 0,
): Promise<TaggedCandidate[]> => {
  try {
    const activeDiscoveryId = providersHost.getActive('discovery');
    if (!activeDiscoveryId) {
      return [];
    }

    const rotatedSeeds = rotateArrayBySeed(seedTracks, seed);
    const recommendations = await discoveryHost.getRecommendations(
      rotatedSeeds.slice(0, 5),
      { variety, limit: 20 },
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
  const candidates: TaggedCandidate[] = [];
  const defaultSeeds = [
    'Pop Hits',
    'Rock Classics',
    'Reggaeton Mix',
    'Electronic Music',
    'Top Exitos',
    'Indie Espanol',
  ];
  const rotatedArtists = rotateArrayBySeed(topArtists.slice(0, 12), seed);
  const rotatedGenres = rotateArrayBySeed(topGenres, seed);
  const rotatedSeedTracks = rotateArrayBySeed(seedTracks, seed);

  const unlinkedArtists = topArtists
    .slice(4, 14)
    .filter((artist) => !artist.spotifyUri)
    .slice(0, 3)
    .map((artist) => artist.name);

  const seedTrackQueries = rotatedSeedTracks
    .slice(0, 3)
    .map((track) => `${track.artists?.[0]?.name ?? ''} ${track.title}`.trim())
    .filter((query) => query.length > 0);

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
  ).slice(0, 7);

  for (const query of queries) {
    try {
      if (provider.search) {
        const results = await provider.search({
          query,
          types: ['tracks'],
        });
        if (results.tracks && Array.isArray(results.tracks)) {
          for (const track of results.tracks.slice(0, 10)) {
            candidates.push({ track, source: 'search' });
          }
        }
      } else if (provider.searchTracks) {
        const tracks = await provider.searchTracks({ query, limit: 10 });
        if (Array.isArray(tracks)) {
          for (const track of tracks.slice(0, 10)) {
            candidates.push({ track, source: 'search' });
          }
        }
      }
    } catch {
      // ignore
    }
  }

  return candidates;
};

export const PersonalizedMixWidget: FC = () => {
  const { t } = useTranslation('dashboard');
  const queryClient = useQueryClient();
  const [visibleTracks, setVisibleTracks] = useState<Track[]>();
  const [topGenres, setTopGenres] = useState<GenreScore[]>([]);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [sessionMountSeed] = useState(() =>
    process.env.NODE_ENV === 'test'
      ? 0
      : Math.floor(Date.now() / (1000 * 60 * 5)),
  );
  const effectiveSeed = refreshNonce > 0 ? refreshNonce : sessionMountSeed;
  const blacklistState = useBlacklist();
  const discoveryVariety = useSettingsStore(
    (state) =>
      (state.getValue('core.playback.discoveryVariety') as number) ?? 0.5,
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
      effectiveSeed,
    ],
    enabled: metadataProviders.length > 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: async () => {
      const topArtists = await personalizationEngine.getTopArtists();
      const fetchedGenres = await personalizationEngine.getTopGenres(5);
      setTopGenres(fetchedGenres);
      const seedTracks = await personalizationEngine.getSeedTracks(
        8,
        effectiveSeed,
      );
      const listens = await personalizationEngine.getListenRecords();
      const blacklist = await personalizationEngine.getBlacklist();

      const hasSpotifyCapabilities =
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

      const candidateSources = await Promise.allSettled([
        hasSpotifyCapabilities && eligibleArtists.length > 0
          ? fetchTopTracksForArtists(
              metadataProvider,
              eligibleArtists,
              10,
              effectiveSeed,
            )
          : Promise.resolve([]),

        hasSpotifyCapabilities && eligibleArtists.length > 0
          ? fetchRelatedArtistTracks(
              metadataProvider,
              eligibleArtists,
              6,
              effectiveSeed,
            )
          : Promise.resolve([]),

        seedTracks.length > 0
          ? fetchRadioRecommendations(
              seedTracks,
              discoveryVariety,
              effectiveSeed,
            )
          : Promise.resolve([]),

        fetchSearchFallback(
          metadataProvider,
          topArtists,
          fetchedGenres,
          seedTracks,
          effectiveSeed,
        ),
      ]);

      let allCandidates: TaggedCandidate[] = candidateSources.flatMap(
        (result) => (result.status === 'fulfilled' ? result.value : []),
      );

      if (allCandidates.length === 0) {
        for (const altProvider of metadataProviders) {
          if (altProvider.id !== metadataProvider?.id) {
            const fallbackResults = await fetchSearchFallback(
              altProvider,
              topArtists,
              fetchedGenres,
              seedTracks,
              effectiveSeed,
            );
            if (fallbackResults.length > 0) {
              allCandidates = fallbackResults;
              break;
            }
          }
        }
      }

      if (allCandidates.length === 0) {
        return [];
      }

      return personalizationEngine.scoreAndRankTracks(
        allCandidates,
        topArtists,
        listens,
        blacklist,
        discoveryVariety,
        effectiveSeed,
      );
    },
    staleTime: 60 * 1000,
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
    setVisibleTracks(undefined);
    setPage(0);
  }, [activeProviderId, activeDiscoveryId]);

  const handleRefresh = () => {
    setPage(0);
    setRefreshNonce((previousNonce) => previousNonce + 1);
  };

  if (
    renderedTracks !== undefined &&
    renderedTracks.length === 0 &&
    !isLoading &&
    !isFetching
  ) {
    return null;
  }

  return (
    <div
      data-testid="dashboard-personalized-mix"
      className="flex flex-col gap-2.5"
    >
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2.5">
          {!isCapacitorEnvironment() && (
            <SparklesIcon className="text-primary size-5" />
          )}
          <h2 className="text-2xl font-black tracking-tight text-white select-none">
            {t('personalizedMix.title', 'Recomendado para ti')}
          </h2>
          <Button
            variant="ghost"
            size="icon"
            data-testid="refresh-recommendations-button"
            className="h-7 w-7 rounded-full text-zinc-400 transition-transform hover:text-white active:scale-90"
            aria-label={t('refresh')}
            title={t('refresh')}
            disabled={isFetching}
            onClick={() => void handleRefresh()}
          >
            <RotateCw
              className={`size-3.5 ${isFetching ? 'animate-spin' : ''}`}
            />
          </Button>

          {!isCapacitorEnvironment() && totalPages >= 1 && (
            <div className="border-border/40 bg-background-secondary/60 text-foreground-secondary ml-2 flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold backdrop-blur-md">
              <Button
                variant="ghost"
                size="icon"
                data-testid="recommendations-prev-page"
                className="h-5 w-5 rounded-full text-zinc-400 hover:text-white disabled:opacity-30"
                disabled={page === 0}
                onClick={() =>
                  setPage((previousPage) => Math.max(0, previousPage - 1))
                }
              >
                <ChevronLeft className="size-3.5" />
              </Button>
              <span className="text-foreground min-w-[3rem] text-center text-xs">
                {page + 1} / {totalPages}
              </span>
              <Button
                variant="ghost"
                size="icon"
                data-testid="recommendations-next-page"
                className="h-5 w-5 rounded-full text-zinc-400 hover:text-white disabled:opacity-30"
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

        <div className="flex flex-wrap items-center gap-3">
          {topGenres.slice(0, 3).map((genreScore) => (
            <Badge
              key={genreScore.genre}
              variant="pill"
              className="text-xs capitalize"
            >
              {genreScore.genre}
            </Badge>
          ))}
          <Badge variant="pill" className="text-xs">
            {t('personalizedMix.badge')}
          </Badge>
        </div>
      </div>

      {!isCapacitorEnvironment() && (
        <p className="text-foreground-secondary text-xs">
          {t('personalizedMix.description')}
        </p>
      )}

      {renderedTracks === undefined && (isLoading || isFetching) ? (
        <div className="flex items-center justify-center p-8">
          <Loader data-testid="dashboard-personalized-loader" size="lg" />
        </div>
      ) : isCapacitorEnvironment() ? (
        <MobileTrackPages
          tracks={renderedTracks ?? []}
          pageSize={10}
          variant="queue"
        />
      ) : (
        <ConnectedTrackTable
          tracks={paginatedTracks}
          playbackTracks={renderedTracks ?? []}
          features={{ filterable: false, playAll: true, addAllToQueue: true }}
          display={{ displayDuration: false }}
        />
      )}
    </div>
  );
};
