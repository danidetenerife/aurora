import { Link } from '@tanstack/react-router';
import { FC } from 'react';

import { useTranslation } from '@aurora/i18n';
import { pickArtwork } from '@aurora/model';
import { Loader, StatChip } from '@aurora/ui';

import { ConnectedFavoriteButton } from '../../../components/ConnectedFavoriteButton';
import { useAlbumDetails } from '../hooks/useAlbumDetails';

type AlbumHeaderProps = {
  providerId: string;
  albumId: string;
};

export const AlbumHeader: FC<AlbumHeaderProps> = ({ providerId, albumId }) => {
  const { t } = useTranslation('album');
  const {
    data: album,
    isLoading,
    isError,
  } = useAlbumDetails(providerId, albumId);

  if (isLoading) {
    return (
      <div className="flex h-100 w-full items-center justify-center">
        <Loader size="xl" data-testid="album-header-loader" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex h-100 w-full flex-col items-center justify-center gap-3 p-6">
        <div className="text-accent-red">{t('errors.failedToLoadDetails')}</div>
      </div>
    );
  }

  if (!album) {
    return null;
  }

  const cover = pickArtwork(album.artwork, 'cover', 600);
  const releaseYear = album.releaseDate
    ? Number(album.releaseDate.dateIso.slice(0, 4)) ||
      new Date(album.releaseDate.dateIso).getFullYear()
    : undefined;
  const trackCount = album.tracks?.length ?? 0;

  return (
    <div className="aurora-hero-stage bg-background-tertiary relative mx-6 mt-6 flex flex-col gap-6 overflow-hidden rounded-2xl p-6 sm:p-7 md:flex-row md:items-end">
      <ConnectedFavoriteButton
        type="album"
        source={{ provider: providerId, id: albumId }}
        data={{
          title: album.title,
          artists: album.artists?.map((artistCredit) => ({
            name: artistCredit.name,
            source: artistCredit.source ?? {
              provider: providerId,
              id: artistCredit.name,
            },
          })),
          artwork: album.artwork,
        }}
        className="bg-background-input hover:bg-border-input absolute top-4 right-4 z-20 rounded-full border-0"
        data-testid="album-favorite-button"
      />
      {cover && (
        <img
          src={cover.url}
          alt={album.title}
          referrerPolicy="no-referrer"
          className="relative z-10 h-52 w-52 shrink-0 rounded-xl object-cover shadow-lg select-none sm:h-60 sm:w-60"
        />
      )}

      <div className="relative z-10 flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex flex-col gap-2">
          <span className="bg-background-input text-foreground-secondary inline-flex w-fit items-center rounded-full px-3 py-0.5 text-xs font-semibold">
            Álbum
          </span>
          <h1 className="aurora-hero-heading font-heading text-3xl leading-tight font-bold tracking-tight sm:text-5xl">
            {album.title}
          </h1>
          <div className="text-foreground-secondary block text-base sm:text-lg">
            by{' '}
            {album.artists.map((artist, index) => (
              <span key={artist.name}>
                {index > 0 && ', '}
                {artist.source && (
                  <Link
                    to="/artist/$providerId/$artistId"
                    params={{ providerId, artistId: artist.source.id }}
                    className="text-foreground font-semibold hover:underline"
                  >
                    {artist.name}
                  </Link>
                )}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          {album.genres && album.genres.length > 0 && (
            <StatChip value={album.genres.join(', ')} label={t('genre')} />
          )}
          {releaseYear && <StatChip value={releaseYear} label={t('year')} />}
          <StatChip value={trackCount} label={t('tracks')} />
        </div>
      </div>
    </div>
  );
};
