import { useNavigate } from '@tanstack/react-router';
import { Disc3, Music, User } from 'lucide-react';
import { type FC } from 'react';

import { useTranslation } from '@aurora/i18n';

import { isCapacitorEnvironment } from '../../services/universalStore';
import { useFavoritesStore } from '../../stores/favoritesStore';

type FavoritesTabId = 'tracks' | 'albums' | 'artists';

type MobileFavoritesTabsProps = {
  activeTab: FavoritesTabId;
};

export const MobileFavoritesTabs: FC<MobileFavoritesTabsProps> = ({
  activeTab,
}) => {
  const { t } = useTranslation('search');
  const navigate = useNavigate();
  const tracksCount = useFavoritesStore((state) => state.tracks.length);
  const albumsCount = useFavoritesStore((state) => state.albums.length);
  const artistsCount = useFavoritesStore((state) => state.artists.length);

  if (!isCapacitorEnvironment()) {
    return null;
  }

  const tabs: Array<{
    id: FavoritesTabId;
    to: '/favorites/tracks' | '/favorites/albums' | '/favorites/artists';
    label: string;
    count: number;
    icon: typeof Music;
  }> = [
    {
      id: 'tracks',
      to: '/favorites/tracks',
      label: t('results.tracks'),
      count: tracksCount,
      icon: Music,
    },
    {
      id: 'albums',
      to: '/favorites/albums',
      label: t('results.albums'),
      count: albumsCount,
      icon: Disc3,
    },
    {
      id: 'artists',
      to: '/favorites/artists',
      label: t('results.artists'),
      count: artistsCount,
      icon: User,
    },
  ];

  return (
    <div
      role="tablist"
      data-testid="mobile-favorites-tabs"
      className="no-scrollbar mb-3 flex shrink-0 items-center gap-2 overflow-x-auto pb-1 select-none"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            data-testid={`mobile-favorites-tab-${tab.id}`}
            onClick={() => void navigate({ to: tab.to, replace: true })}
            className={`flex flex-none cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-all active:scale-95 ${
              isActive
                ? 'border-foreground bg-foreground text-background border font-semibold shadow-xs'
                : 'bg-card/85 text-foreground-secondary hover:text-foreground border border-white/[0.08] hover:bg-white/[0.08]'
            }`}
          >
            <Icon className="size-4" />
            <span>{tab.label}</span>
            {tab.count > 0 && (
              <span className="text-xs opacity-70">{tab.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
};
