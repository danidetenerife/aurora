import { useNavigate } from '@tanstack/react-router';
import { FC } from 'react';

import { useTranslation } from '@aurora/i18n';
import { pickArtwork } from '@aurora/model';
import { MetadataProvider } from '@aurora/plugin-sdk';
import { Card, CardGrid, Loader } from '@aurora/ui';

import { ConnectedFavoriteButton } from '../../../components/ConnectedFavoriteButton';
import { useActiveProvider } from '../../../hooks/useActiveProvider';
import { useArtistAlbums } from '../hooks/useArtistAlbums';

type ArtistAlbumsGridProps = {
  providerId: string;
  artistId: string;
  'data-testid'?: string;
};

export const ArtistAlbumsGrid: FC<ArtistAlbumsGridProps> = ({
  providerId,
  artistId,
  'data-testid': dataTestId,
}) => {
  const navigate = useNavigate();
  const { t } = useTranslation('artist');
  const {
    data: albums,
    isLoading,
    isError,
  } = useArtistAlbums(providerId, artistId);

  const provider = useActiveProvider('metadata') as
    | MetadataProvider
    | undefined;

  if (isLoading) {
    return (
      <div
        className="flex items-center justify-center p-8"
        data-testid={dataTestId}
      >
        <Loader data-testid="artist-albums-loader" />
      </div>
    );
  }

  if (isError) {
    return (
      <div
        className="flex flex-col items-start gap-3 p-8"
        data-testid={dataTestId}
      >
        <div className="text-accent-red">{t('errors.failedToLoadAlbums')}</div>
      </div>
    );
  }

  return (
    <CardGrid data-testid={dataTestId} className="mx-6 pb-8">
      {albums?.map((album) => (
        <Card
          key={album.source.id}
          title={album.title}
          subtitle={album.artists?.map((artist) => artist.name).join(', ')}
          src={pickArtwork(album.artwork, 'cover', 300)?.url}
          action={
            <ConnectedFavoriteButton
              type="album"
              source={album.source}
              data={album}
              size="sm"
            />
          }
          onClick={() =>
            navigate({
              to: `/album/${album.source.provider || provider?.id || providerId}/${album.source.id}`,
            })
          }
        />
      ))}
    </CardGrid>
  );
};
