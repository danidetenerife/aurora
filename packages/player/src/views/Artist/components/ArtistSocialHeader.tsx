import {
  ListMusic,
  LucideIcon,
  MapPin,
  Music,
  UserPlus,
  Users,
} from 'lucide-react';
import { FC } from 'react';

import { useTranslation } from '@aurora/i18n';
import { pickArtwork } from '@aurora/model';
import { Loader, StatChip } from '@aurora/ui';

import { ConnectedFavoriteButton } from '../../../components/ConnectedFavoriteButton';
import { useArtistCardImage } from '../../Favorites/useArtistCardImage';
import { useArtistSocialStats } from '../hooks/useArtistSocialStats';

const AVATAR_SIZE_PX = 300;

const compactFormatter = new Intl.NumberFormat('en', { notation: 'compact' });

const formatCompact = (value: number): string => compactFormatter.format(value);

type StatDefinition = {
  key: string;
  icon: LucideIcon;
  labelKey: string;
  value: number | undefined;
};

type ActiveStat = StatDefinition & { value: number };

type ArtistSocialHeaderProps = {
  providerId: string;
  artistId: string;
};

export const ArtistSocialHeader: FC<ArtistSocialHeaderProps> = ({
  providerId,
  artistId,
}) => {
  const { t } = useTranslation('artist');
  const {
    data: stats,
    isLoading,
    isError,
  } = useArtistSocialStats(providerId, artistId);

  const avatarUrl = useArtistCardImage(
    stats?.name ?? '',
    pickArtwork(stats?.artwork, 'avatar', AVATAR_SIZE_PX)?.url,
    providerId,
  );

  if (isLoading) {
    return (
      <div
        className="m-4 flex items-center justify-center"
        data-testid="artist-social-header"
      >
        <Loader data-testid="artist-social-header-loader" />
      </div>
    );
  }

  if (isError) {
    return (
      <div
        className="m-4 flex flex-col items-start gap-3"
        data-testid="artist-social-header"
      >
        <div className="text-accent-red">
          {t('errors.failedToLoadSocialStats')}
        </div>
      </div>
    );
  }

  if (!stats) {
    return null;
  }

  const location = [stats.city, stats.country].filter(Boolean).join(', ');

  const statDefinitions = [
    {
      key: 'followers',
      icon: Users,
      labelKey: 'followers',
      value: stats.followersCount,
    },
    {
      key: 'followings',
      icon: UserPlus,
      labelKey: 'followings',
      value: stats.followingsCount,
    },
    {
      key: 'tracks',
      icon: Music,
      labelKey: 'tracks',
      value: stats.trackCount,
    },
    {
      key: 'playlists',
      icon: ListMusic,
      labelKey: 'playlists',
      value: stats.playlistCount,
    },
  ].filter(
    (stat): stat is ActiveStat => stat.value !== undefined && stat.value > 0,
  );

  return (
    <div
      className="aurora-hero-stage relative mx-6 mt-6 mb-6 overflow-hidden rounded-3xl border border-white/[0.09] p-6 sm:p-7"
      data-testid="artist-social-header"
    >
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
        data={{ name: stats.name, artwork: stats.artwork }}
        className="absolute top-4 right-4 z-20 rounded-full border border-white/[0.12] bg-white/[0.07] backdrop-blur-md hover:bg-white/[0.14]"
        data-testid="artist-favorite-button"
      />
      <div className="relative z-10 flex items-center gap-6">
        {avatarUrl && (
          <img
            className="h-28 w-28 shrink-0 rounded-full border-2 border-white/15 object-cover shadow-[0_16px_36px_rgba(0,0,0,0.65)] sm:h-32 sm:w-32"
            src={avatarUrl}
            alt={`${stats.name} avatar`}
            referrerPolicy="no-referrer"
          />
        )}
        <div className="flex flex-col gap-2">
          <h2 className="aurora-hero-heading font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
            {stats.name}
          </h2>
          {location && (
            <span className="text-foreground-secondary inline-flex w-fit items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.07] px-3 py-0.5 text-xs font-semibold backdrop-blur-md">
              <MapPin size={13} className="text-primary" />
              {location}
            </span>
          )}
        </div>
      </div>
      {statDefinitions.length > 0 && (
        <div className="relative z-10 mt-6 flex flex-wrap gap-3">
          {statDefinitions.map((stat) => (
            <StatChip
              key={stat.key}
              value={formatCompact(stat.value)}
              label={t(stat.labelKey)}
              icon={<stat.icon size={16} />}
            />
          ))}
        </div>
      )}
    </div>
  );
};
