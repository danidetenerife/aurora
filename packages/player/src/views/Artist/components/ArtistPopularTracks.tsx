import { FC } from 'react';

import { useTranslation } from '@aurora/i18n';
import { Loader } from '@aurora/ui';

import { ConnectedTrackTable } from '../../../components/ConnectedTrackTable';
import { useArtistTopTracks } from '../hooks/useArtistTopTracks';

type ArtistPopularTracksProps = {
  providerId: string;
  artistId: string;
};

export const ArtistPopularTracks: FC<ArtistPopularTracksProps> = ({
  providerId,
  artistId,
}) => {
  const { t } = useTranslation('artist');
  const {
    data: tracks,
    isLoading,
    isError,
  } = useArtistTopTracks(providerId, artistId);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-4">
        <Loader data-testid="popular-tracks-loader" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="text-accent-red p-4">
        {t('errors.failedToLoadPopularTracks')}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-heading text-foreground text-xl font-semibold tracking-tight">
        {t('popularTracks')}
      </h2>
      <ConnectedTrackTable
        tracks={tracks ?? []}
        features={{ filterable: false, playAll: true, addAllToQueue: true }}
        display={{ displayDuration: true }}
      />
    </div>
  );
};
