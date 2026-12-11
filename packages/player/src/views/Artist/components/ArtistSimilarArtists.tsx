import { Link } from '@tanstack/react-router';
import isEmpty from 'lodash-es/isEmpty';
import { FC } from 'react';

import { useTranslation } from '@aurora/i18n';
import { pickArtwork } from '@aurora/model';
import { Loader } from '@aurora/ui';

import { useArtistRelatedArtists } from '../hooks/useArtistRelatedArtists';

type ArtistSimilarArtistsProps = {
  providerId: string;
  artistId: string;
};

export const ArtistSimilarArtists: FC<ArtistSimilarArtistsProps> = ({
  providerId,
  artistId,
}) => {
  const { t } = useTranslation('artist');
  const {
    data: artists,
    isLoading,
    isError,
  } = useArtistRelatedArtists(providerId, artistId);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-4">
        <Loader data-testid="similar-artists-loader" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="text-accent-red p-4">
        {t('errors.failedToLoadSimilarArtists')}
      </div>
    );
  }

  return (
    !isEmpty(artists) && (
      <div className="flex flex-col gap-3">
        <h2 className="font-heading text-foreground text-xl font-semibold tracking-tight">
          {t('similar')}
        </h2>
        <ul className="bg-card/80 divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07]">
          {artists!.slice(0, 5).map((a) => {
            const thumb = pickArtwork(a.artwork, 'thumbnail', 64);
            const avatar = thumb ?? pickArtwork(a.artwork, 'avatar', 64);
            return (
              <li key={a.source.id}>
                <Link
                  to="/artist/$providerId/$artistId"
                  params={{ providerId, artistId: a.source.id }}
                  className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-white/[0.05]"
                >
                  {avatar ? (
                    <img
                      src={avatar.url}
                      alt={a.name}
                      referrerPolicy="no-referrer"
                      className="h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-white/10"
                    />
                  ) : (
                    <div className="bg-background-tertiary h-10 w-10 shrink-0 rounded-full" />
                  )}
                  <span className="text-foreground text-sm leading-snug font-medium break-normal [overflow-wrap:anywhere] whitespace-normal">
                    {a.name}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    )
  );
};
