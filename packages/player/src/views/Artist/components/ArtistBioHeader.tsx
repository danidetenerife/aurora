import { FC } from 'react';

import { pickArtwork } from '@aurora/model';
import { Loader } from '@aurora/ui';

import { ConnectedFavoriteButton } from '../../../components/ConnectedFavoriteButton';
import { useArtistCardImage } from '../../Favorites/useArtistCardImage';
import { useArtistBio } from '../hooks/useArtistBio';
import { ArtistErrorBanner } from './ArtistErrorBanner';

const AVATAR_SIZE_PX = 300;

type ArtistBioHeaderProps = {
  providerId: string;
  artistId: string;
};

export const ArtistBioHeader: FC<ArtistBioHeaderProps> = ({
  providerId,
  artistId,
}) => {
  const {
    data: artist,
    isLoading,
    isError,
    error,
    refetch,
  } = useArtistBio(providerId, artistId);

  const avatarUrl = useArtistCardImage(
    artist?.name ?? '',
    pickArtwork(artist?.artwork, 'avatar', AVATAR_SIZE_PX)?.url,
    providerId,
  );

  if (isLoading) {
    return (
      <div className="aurora-hero-stage mx-6 mt-6 mb-6 flex min-h-40 items-center justify-center rounded-3xl border border-white/[0.08] p-6">
        <Loader size="xl" data-testid="artist-header-loader" />
      </div>
    );
  }

  if (isError) {
    return (
      <ArtistErrorBanner
        providerId={providerId}
        artistId={artistId}
        bioError={error}
        onRetry={() => void refetch()}
      />
    );
  }

  if (!artist) {
    return null;
  }

  return (
    <div className="aurora-hero-stage relative mx-6 mt-6 mb-6 overflow-hidden rounded-3xl border border-white/[0.09] p-6 sm:p-7">
      {avatarUrl && (
        <img
          src={avatarUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 size-full scale-125 object-cover opacity-22 blur-3xl saturate-150"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0c1018]/92 via-[#0f1420]/78 to-[#0e121c]/50"
      />
      <ConnectedFavoriteButton
        type="artist"
        source={{ provider: providerId, id: artistId }}
        data={{ name: artist.name, artwork: artist.artwork }}
        className="absolute top-4 right-4 z-20 rounded-full border border-white/[0.12] bg-white/[0.07] backdrop-blur-md hover:bg-white/[0.14]"
        data-testid="artist-favorite-button"
      />
      <div className="relative z-10 flex items-center gap-6">
        {avatarUrl && (
          <img
            className="h-28 w-28 shrink-0 rounded-full border-2 border-white/15 object-cover shadow-[0_16px_36px_rgba(0,0,0,0.65)] sm:h-36 sm:w-36"
            src={avatarUrl}
            alt={`${artist.name} avatar`}
            referrerPolicy="no-referrer"
          />
        )}
        <div className="flex min-w-0 flex-col gap-2 pr-10">
          <span className="text-primary inline-flex w-fit items-center rounded-full border border-white/[0.1] bg-white/[0.06] px-3 py-0.5 text-xs font-semibold backdrop-blur-md">
            Artista
          </span>
          <h1 className="aurora-hero-heading font-heading min-w-0 text-3xl leading-tight font-semibold tracking-tight sm:text-5xl">
            {artist.name}
          </h1>
        </div>
      </div>
    </div>
  );
};
