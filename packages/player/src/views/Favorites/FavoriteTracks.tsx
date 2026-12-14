import { Heart, Music, Play, Shuffle } from 'lucide-react';
import { useEffect, useMemo, type FC } from 'react';

import { useTranslation } from '@aurora/i18n';
import { EmptyState, ViewShell } from '@aurora/ui';

import { ConnectedTrackTable } from '../../components/ConnectedTrackTable';
import { MobileQueueStyleTrackList } from '../../components/MobileQueueStyleTrackList';
import { useQueueActions } from '../../hooks/useQueueActions';
import { enrichFavoriteTracks } from '../../services/artworkEnricher';
import { isCapacitorEnvironment } from '../../services/universalStore';
import { useFavoritesStore } from '../../stores/favoritesStore';
import { sortByAddedAtDesc } from '../../utils/sort';
import { MobileFavoritesTabs } from './MobileFavoritesTabs';

export const FavoriteTracks: FC = () => {
  const { t } = useTranslation('favorites');
  const favorites = useFavoritesStore((state) => state.tracks);
  const queueActions = useQueueActions();

  useEffect(() => {
    void enrichFavoriteTracks();
  }, [favorites]);

  const sortedTracks = useMemo(
    () => sortByAddedAtDesc(favorites).map((entry) => entry.ref),
    [favorites],
  );

  const hasDuration = sortedTracks.some((track) => track.durationMs != null);
  const isMobile = isCapacitorEnvironment();

  const handleShufflePlay = () => {
    if (sortedTracks.length === 0) {
      return;
    }
    const shuffled = [...sortedTracks].sort(() => Math.random() - 0.5);
    queueActions.playTracks(shuffled, 0);
  };

  return (
    <ViewShell
      data-testid="favorite-tracks-view"
      title={t('tracks.title')}
      classes={isMobile ? { root: 'aurora-mobile-library' } : undefined}
    >
      <MobileFavoritesTabs activeTab="tracks" />
      {sortedTracks.length === 0 ? (
        <EmptyState
          icon={<Music size={34} />}
          title={t('tracks.empty')}
          description={t('tracks.emptyDescription')}
          className="flex-1"
        />
      ) : isMobile ? (
        <MobileQueueStyleTrackList tracks={sortedTracks} />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-5">
          <div className="aurora-hero-stage bg-background-tertiary relative flex shrink-0 flex-wrap items-center justify-between gap-4 overflow-hidden rounded-2xl p-5 sm:px-6">
            <div className="relative z-10 flex items-center gap-4">
              <div className="bg-primary text-primary-foreground flex size-14 shrink-0 items-center justify-center rounded-xl">
                <Heart className="size-7 fill-current" aria-hidden="true" />
              </div>
              <div>
                <div className="text-foreground-secondary text-xs font-semibold">
                  Tu colección guardada
                </div>
                <div className="font-heading text-foreground mt-0.5 text-xl font-bold tracking-tight tabular-nums">
                  {sortedTracks.length}{' '}
                  {sortedTracks.length === 1 ? 'canción' : 'canciones'}
                </div>
              </div>
            </div>

            <div className="relative z-10 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => queueActions.playTracks(sortedTracks, 0)}
                className="bg-primary text-primary-foreground inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-[transform,filter] duration-150 hover:brightness-105 active:scale-[0.97]"
              >
                <Play className="size-4 fill-current" aria-hidden="true" />
                <span>Reproducir todo</span>
              </button>
              <button
                type="button"
                onClick={handleShufflePlay}
                className="bg-background-input text-foreground hover:bg-border-input inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors active:scale-[0.97]"
              >
                <Shuffle className="size-4" aria-hidden="true" />
                <span>Aleatorio</span>
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1">
            <ConnectedTrackTable
              tracks={sortedTracks}
              features={{
                header: true,
                filterable: true,
                sortable: true,
                playAll: true,
                addAllToQueue: true,
              }}
              display={{
                displayThumbnail: true,
                displayArtist: true,
                displayDuration: hasDuration,
                displayQueueControls: true,
              }}
            />
          </div>
        </div>
      )}
    </ViewShell>
  );
};
