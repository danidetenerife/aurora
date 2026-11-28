import { FC, useCallback, useMemo } from 'react';

import { useTranslation } from '@aurora/i18n';
import { AlbumRef, pickArtwork } from '@aurora/model';
import type { AttributedResult } from '@aurora/plugin-sdk';
import type { CardsRowItem } from '@aurora/ui';

import { ConnectedFavoriteButton } from '../../../components/ConnectedFavoriteButton';
import {
  isArtistNameBlacklisted,
  useBlacklist,
} from '../../../hooks/useBlacklist';
import { useDashboardNewReleases } from '../hooks/useDashboardData';
import { useNavigateToEntity } from '../hooks/useNavigateToEntity';
import { DashboardCardsWidget } from './DashboardCardsWidget';

export const NewReleasesWidget: FC = () => {
  const { t } = useTranslation('dashboard');
  const { data: results, isLoading } = useDashboardNewReleases();
  const navigateToEntity = useNavigateToEntity();
  const blacklist = useBlacklist();

  const filteredResults = useMemo(
    () =>
      results
        ?.map((result) => ({
          ...result,
          items: result.items.filter(
            (album) =>
              !(album.artists ?? []).some((artist) =>
                isArtistNameBlacklisted(artist.name, blacklist.artists),
              ),
          ),
        }))
        .filter((result) => result.items.length > 0),
    [results, blacklist.artists],
  );

  const mapRelease = useCallback(
    (album: AlbumRef, result: AttributedResult<AlbumRef>): CardsRowItem => ({
      id: `${result.providerId}-${album.source.id}`,
      title: album.title,
      subtitle: album.artists?.map((artist) => artist.name).join(', '),
      imageUrl: pickArtwork(album.artwork, 'cover', 300)?.url,
      action: (
        <ConnectedFavoriteButton
          type="album"
          source={album.source}
          data={album}
          size="sm"
        />
      ),
      onClick: () =>
        navigateToEntity(
          {
            name: album.artists?.length
              ? `${album.artists.map((artist) => artist.name).join(', ')} ${album.title}`
              : album.title,
            sourceId: album.source.id,
          },
          result,
          'album',
        ),
    }),
    [navigateToEntity],
  );

  return (
    <DashboardCardsWidget
      data-testid="dashboard-new-releases"
      results={filteredResults}
      isLoading={isLoading}
      title={t('new-releases')}
      labels={{
        filterPlaceholder: t('filter-releases'),
        nothingFound: t('nothing-found'),
      }}
      mapItem={mapRelease}
    />
  );
};
