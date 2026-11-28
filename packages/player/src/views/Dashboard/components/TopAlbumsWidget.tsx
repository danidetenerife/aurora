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
import { useDashboardTopAlbums } from '../hooks/useDashboardData';
import { useNavigateToEntity } from '../hooks/useNavigateToEntity';
import { DashboardCardsWidget } from './DashboardCardsWidget';

export const TopAlbumsWidget: FC = () => {
  const { t } = useTranslation('dashboard');
  const { data: results, isLoading } = useDashboardTopAlbums();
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

  const mapAlbum = useCallback(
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
      data-testid="dashboard-top-albums"
      results={filteredResults}
      isLoading={isLoading}
      title={t('top-albums')}
      labels={{
        filterPlaceholder: t('filter-albums'),
        nothingFound: t('nothing-found'),
      }}
      mapItem={mapAlbum}
    />
  );
};
