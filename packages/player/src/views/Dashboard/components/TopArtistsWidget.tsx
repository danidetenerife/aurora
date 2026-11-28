import { FC, useCallback, useMemo } from 'react';

import { useTranslation } from '@aurora/i18n';
import { ArtistRef, pickArtwork } from '@aurora/model';
import type { AttributedResult } from '@aurora/plugin-sdk';
import type { CardsRowItem } from '@aurora/ui';

import {
  isArtistNameBlacklisted,
  useBlacklist,
} from '../../../hooks/useBlacklist';
import { useDashboardTopArtists } from '../hooks/useDashboardData';
import { useNavigateToEntity } from '../hooks/useNavigateToEntity';
import { DashboardCardsWidget } from './DashboardCardsWidget';

export const TopArtistsWidget: FC = () => {
  const { t } = useTranslation('dashboard');
  const { data: results, isLoading } = useDashboardTopArtists();
  const navigateToEntity = useNavigateToEntity();
  const blacklist = useBlacklist();

  const filteredResults = useMemo(
    () =>
      results
        ?.map((result) => ({
          ...result,
          items: result.items.filter(
            (artist) =>
              !isArtistNameBlacklisted(artist.name, blacklist.artists),
          ),
        }))
        .filter((result) => result.items.length > 0),
    [results, blacklist.artists],
  );

  const mapArtist = useCallback(
    (artist: ArtistRef, result: AttributedResult<ArtistRef>): CardsRowItem => ({
      id: `${result.providerId}-${artist.source.id}`,
      title: artist.name,
      imageUrl: pickArtwork(artist.artwork, 'cover', 300)?.url,
      onClick: () =>
        navigateToEntity(
          { name: artist.name, sourceId: artist.source.id },
          result,
          'artist',
        ),
    }),
    [navigateToEntity],
  );

  return (
    <DashboardCardsWidget
      data-testid="dashboard-top-artists"
      results={filteredResults}
      isLoading={isLoading}
      title={t('top-artists')}
      labels={{
        filterPlaceholder: t('filter-artists'),
        nothingFound: t('nothing-found'),
      }}
      mapItem={mapArtist}
    />
  );
};
