import { Music } from 'lucide-react';
import { useEffect, useMemo, type FC } from 'react';

import { useTranslation } from '@aurora/i18n';
import { EmptyState, ViewShell } from '@aurora/ui';

import { ConnectedTrackTable } from '../../components/ConnectedTrackTable';
import { MobileQueueStyleTrackList } from '../../components/MobileQueueStyleTrackList';
import { enrichFavoriteTracks } from '../../services/artworkEnricher';
import { isCapacitorEnvironment } from '../../services/universalStore';
import { useFavoritesStore } from '../../stores/favoritesStore';
import { sortByAddedAtDesc } from '../../utils/sort';
import { MobileFavoritesTabs } from './MobileFavoritesTabs';

export const FavoriteTracks: FC = () => {
  const { t } = useTranslation('favorites');
  const favorites = useFavoritesStore((state) => state.tracks);

  useEffect(() => {
    void enrichFavoriteTracks();
  }, [favorites]);

  const sortedTracks = useMemo(
    () => sortByAddedAtDesc(favorites).map((entry) => entry.ref),
    [favorites],
  );

  const hasDuration = sortedTracks.some((track) => track.durationMs != null);

  return (
    <ViewShell
      data-testid="favorite-tracks-view"
      title={t('tracks.title')}
      classes={
        isCapacitorEnvironment() ? { root: 'aurora-mobile-library' } : undefined
      }
    >
      <MobileFavoritesTabs activeTab="tracks" />
      {sortedTracks.length === 0 ? (
        <EmptyState
          icon={<Music size={48} />}
          title={t('tracks.empty')}
          description={t('tracks.emptyDescription')}
          className="flex-1"
        />
      ) : isCapacitorEnvironment() ? (
        <MobileQueueStyleTrackList tracks={sortedTracks} />
      ) : (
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
      )}
    </ViewShell>
  );
};
