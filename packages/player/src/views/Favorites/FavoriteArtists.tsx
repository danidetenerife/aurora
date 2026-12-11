import { useNavigate } from '@tanstack/react-router';
import { Trash2, User } from 'lucide-react';
import { FC, useMemo } from 'react';

import { useTranslation } from '@aurora/i18n';
import { pickArtwork } from '@aurora/model';
import { Card, CardGrid, EmptyState, ViewShell } from '@aurora/ui';

import { MobileItemPages } from '../../components/MobileItemPages';
import { isCapacitorEnvironment } from '../../services/universalStore';
import { useFavoritesStore } from '../../stores/favoritesStore';
import { sortByAddedAtDesc } from '../../utils/sort';
import { MobileFavoritesTabs } from './MobileFavoritesTabs';
import { useArtistCardImage } from './useArtistCardImage';

type ArtistCardProps = {
  name: string;
  localArtworkUrl?: string;
  onClick: () => void;
  onRemove: () => void;
  removeLabel: string;
  providerId: string;
};

const ArtistCard: FC<ArtistCardProps> = ({
  name,
  localArtworkUrl,
  onClick,
  onRemove,
  removeLabel,
  providerId,
}) => {
  const resolvedSrc = useArtistCardImage(name, localArtworkUrl, providerId);
  if (isCapacitorEnvironment()) {
    return (
      <div className="mobile-artist-chip">
        <button type="button" onClick={onClick} className="mobile-artist-open">
          {resolvedSrc ? <img src={resolvedSrc} alt="" /> : <User size={24} />}
          <span>{name}</span>
        </button>
        <button
          type="button"
          onClick={onRemove}
          aria-label={removeLabel}
          title={removeLabel}
          className="mobile-artist-remove"
        >
          <Trash2 size={16} />
        </button>
      </div>
    );
  }
  return (
    <div className="group relative w-full max-w-[12.25rem]">
      <Card
        title={name}
        subtitle="Artista"
        src={resolvedSrc}
        onClick={onClick}
        className="w-full [&_img]:rounded-full [&>div:first-child]:rounded-full"
      />
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          event.preventDefault();
          onRemove();
        }}
        title={removeLabel}
        aria-label={removeLabel}
        className="hover:bg-accent-red absolute top-3.5 right-3.5 z-20 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-black/70 text-white opacity-0 shadow-md backdrop-blur-md transition-all group-hover:opacity-100 hover:scale-105 focus-visible:opacity-100 active:scale-95"
      >
        <Trash2 size={14} />
      </button>
    </div>
  );
};

const ArtistCollection: FC<{ items: React.ReactNode[] }> = ({ items }) =>
  isCapacitorEnvironment() ? (
    <MobileItemPages items={items} />
  ) : (
    <CardGrid>{items}</CardGrid>
  );

export const FavoriteArtists: FC = () => {
  const { t } = useTranslation('favorites');
  const navigate = useNavigate();
  const { artists, removeArtist, clearArtists } = useFavoritesStore();

  const sortedArtists = useMemo(() => sortByAddedAtDesc(artists), [artists]);

  return (
    <ViewShell
      data-testid="favorite-artists-view"
      title={t('artists.title')}
      classes={
        isCapacitorEnvironment() ? { root: 'aurora-mobile-library' } : undefined
      }
    >
      <MobileFavoritesTabs activeTab="artists" />
      {sortedArtists.length === 0 ? (
        <EmptyState
          icon={<User size={34} />}
          title={t('artists.empty')}
          description={t('artists.emptyDescription')}
          className="flex-1"
        />
      ) : (
        <div className="relative flex h-full min-h-0 w-full flex-col gap-4">
          <div className="flex shrink-0 items-center justify-between rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-2.5">
            <div className="flex items-center gap-2.5">
              <span className="text-foreground text-sm font-semibold">
                {t('artists.title')}
              </span>
              <span className="text-foreground-secondary rounded-full border border-white/[0.08] bg-white/[0.05] px-2.5 py-0.5 text-xs font-medium tabular-nums">
                {sortedArtists.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                void clearArtists();
              }}
              aria-label={t('artists.clearAll', 'Borrar todos')}
              title={t('artists.clearAll', 'Borrar todos')}
              className="text-accent-red hover:bg-accent-red/15 focus-visible:outline-accent-red pointer-events-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline-2"
            >
              <Trash2 size={16} />
            </button>
          </div>
          <ArtistCollection
            items={sortedArtists.map((entry) => {
              const localArtworkUrl =
                pickArtwork(entry.ref?.artwork, 'avatar', 300)?.url ??
                pickArtwork(entry.ref?.artwork, 'cover', 300)?.url;
              const artistName = entry.ref?.name ?? 'Unknown Artist';
              const sourceId = entry.ref?.source?.id ?? artistName;
              const sourceProvider = entry.ref?.source?.provider ?? 'spotify';

              return (
                <ArtistCard
                  key={`${sourceProvider}-${sourceId}-${artistName}`}
                  name={artistName}
                  providerId={sourceProvider}
                  localArtworkUrl={localArtworkUrl}
                  removeLabel={t(
                    'actions.removeFromFavorites',
                    'Eliminar de favoritos',
                  )}
                  onRemove={() => {
                    void removeArtist(entry.ref.source, artistName);
                  }}
                  onClick={() => {
                    void navigate({
                      to: `/artist/${sourceProvider}/${encodeURIComponent(sourceId)}`,
                    });
                  }}
                />
              );
            })}
          />
        </div>
      )}
    </ViewShell>
  );
};
