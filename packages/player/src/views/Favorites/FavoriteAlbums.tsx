import { useNavigate } from '@tanstack/react-router';
import { Disc3 } from 'lucide-react';
import { useMemo, useState, type FC } from 'react';

import { useTranslation } from '@aurora/i18n';
import { pickArtwork } from '@aurora/model';
import { Card, CardGrid, EmptyState, ViewShell } from '@aurora/ui';

import { ConnectedFavoriteButton } from '../../components/ConnectedFavoriteButton';
import { isCapacitorEnvironment } from '../../services/universalStore';
import { useFavoritesStore } from '../../stores/favoritesStore';
import { sortByAddedAtDesc } from '../../utils/sort';
import { MobileFavoritesTabs } from './MobileFavoritesTabs';

export const FavoriteAlbums: FC = () => {
  const { t } = useTranslation('favorites');
  const navigate = useNavigate();
  const albums = useFavoritesStore((state) => state.albums);
  const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({});
  const isMobile = isCapacitorEnvironment();

  const sortedAlbums = useMemo(() => sortByAddedAtDesc(albums), [albums]);

  return (
    <ViewShell
      data-testid="favorite-albums-view"
      title={t('albums.title')}
      classes={isMobile ? { root: 'aurora-mobile-library' } : undefined}
    >
      <MobileFavoritesTabs activeTab="albums" />
      {sortedAlbums.length === 0 ? (
        <EmptyState
          icon={<Disc3 size={48} />}
          title={t('albums.empty')}
          description={t('albums.emptyDescription')}
          className="flex-1"
        />
      ) : isMobile ? (
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pb-28">
          {sortedAlbums.map((entry) => {
            const artistName = entry.ref.artists?.[0]?.name;
            const coverUrl = pickArtwork(entry.ref.artwork, 'cover', 300)?.url;
            const showCover = Boolean(coverUrl && !brokenUrls[coverUrl]);
            return (
              <div
                key={`${entry.ref.source.provider}-${entry.ref.source.id}`}
                data-testid="mobile-favorite-album-row"
                className="border-border bg-background-secondary flex items-center gap-3 rounded-xl border p-2.5"
              >
                <button
                  type="button"
                  onClick={() =>
                    navigate({
                      to: `/album/${encodeURIComponent(entry.ref.source.provider)}/${encodeURIComponent(entry.ref.source.id)}`,
                    })
                  }
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left transition-transform active:scale-[0.99]"
                >
                  {showCover ? (
                    <img
                      src={coverUrl}
                      alt={entry.ref.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenUrls((previous) => ({
                          ...previous,
                          [coverUrl as string]: true,
                        }))
                      }
                      className="size-14 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <div className="bg-card text-foreground-secondary flex size-14 shrink-0 items-center justify-center rounded-xl">
                      <Disc3 size={24} />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-foreground line-clamp-2 text-sm leading-tight font-bold">
                      {entry.ref.title}
                    </div>
                    {artistName && (
                      <div className="text-foreground-secondary mt-0.5 line-clamp-1 text-xs">
                        {artistName}
                      </div>
                    )}
                  </div>
                </button>
                <ConnectedFavoriteButton
                  type="album"
                  source={entry.ref.source}
                  data={{
                    title: entry.ref.title,
                    artists: entry.ref.artists,
                    artwork: entry.ref.artwork,
                  }}
                  size="sm"
                  data-testid="favorite-album-toggle-button"
                />
              </div>
            );
          })}
        </div>
      ) : (
        <CardGrid>
          {sortedAlbums.map((entry) => {
            const artistName = entry.ref.artists?.[0]?.name;
            return (
              <Card
                key={`${entry.ref.source.provider}-${entry.ref.source.id}`}
                title={entry.ref.title}
                subtitle={artistName}
                src={pickArtwork(entry.ref.artwork, 'cover', 300)?.url}
                action={
                  <ConnectedFavoriteButton
                    type="album"
                    source={entry.ref.source}
                    data={{
                      title: entry.ref.title,
                      artists: entry.ref.artists,
                      artwork: entry.ref.artwork,
                    }}
                    size="sm"
                    data-testid="favorite-album-toggle-button"
                  />
                }
                onClick={() =>
                  navigate({
                    to: `/album/${encodeURIComponent(entry.ref.source.provider)}/${encodeURIComponent(entry.ref.source.id)}`,
                  })
                }
              />
            );
          })}
        </CardGrid>
      )}
    </ViewShell>
  );
};
