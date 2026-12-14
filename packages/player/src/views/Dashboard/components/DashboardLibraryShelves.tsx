import { useNavigate } from '@tanstack/react-router';
import { Disc3, Play, User } from 'lucide-react';
import { FC, useMemo } from 'react';

import { pickArtwork, type Track } from '@aurora/model';

import { useQueueActions } from '../../../hooks/useQueueActions';
import { useFavoritesStore } from '../../../stores/favoritesStore';
import { useProvidersStore } from '../../../stores/providersStore';
import { useListeningHistory } from '../../History/hooks/queries/useListeningHistory';

export const DashboardLibraryShelves: FC = () => {
  const navigate = useNavigate();
  const queueActions = useQueueActions();
  const favoriteArtists = useFavoritesStore((state) => state.artists);
  const { data: historyPage } = useListeningHistory({ limit: 16, offset: 0 });

  const recentTracks = useMemo<Track[]>(() => {
    const items = historyPage?.items ?? [];
    const seen = new Set<string>();
    const unique: Track[] = [];

    for (const entry of items) {
      const artistName = entry.artists?.[0] ?? '';
      const key = `${artistName.toLowerCase()}::${entry.title.toLowerCase()}`;
      if (!entry.title || seen.has(key)) {
        continue;
      }
      seen.add(key);
      unique.push({
        title: entry.title,
        artists: (entry.artists?.length ? entry.artists : ['Artista']).map(
          (name) => ({ name, roles: [] }),
        ),
        durationMs: entry.durationMs ?? undefined,
        artwork: entry.artworkUrl
          ? {
              items: [
                {
                  url: entry.artworkUrl,
                  purpose: 'cover',
                  width: 320,
                  height: 320,
                  source: {
                    provider: entry.provider || 'youtube-music',
                    id: entry.providerId || entry.playId,
                  },
                },
              ],
            }
          : undefined,
        source: {
          provider: entry.provider || 'youtube-music',
          id: entry.providerId || entry.playId,
        },
      });
      if (unique.length >= 6) {
        break;
      }
    }

    return unique;
  }, [historyPage]);

  const displayArtists = useMemo(
    () => favoriteArtists.slice(0, 10),
    [favoriteArtists],
  );

  if (recentTracks.length === 0 && displayArtists.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-9">
      {recentTracks.length > 0 && (
        <section
          data-testid="dashboard-recent-history"
          className="aurora-reveal flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-3 px-1">
            <div>
              <h2 className="font-heading text-foreground text-xl leading-7 font-semibold tracking-tight sm:text-2xl sm:leading-8">
                Escuchado recientemente
              </h2>
            </div>
            <button
              type="button"
              onClick={() => void navigate({ to: '/history' })}
              className="text-foreground-secondary hover:text-foreground cursor-pointer text-xs font-semibold transition-colors"
            >
              Ver todo
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3.5 @[520px]:grid-cols-3 @[820px]:grid-cols-6">
            {recentTracks.map((track, index) => {
              const artworkUrl =
                pickArtwork(track.artwork, 'cover', 240)?.url ??
                track.artwork?.items?.[0]?.url;
              return (
                <button
                  key={`${track.source?.id}-${index}`}
                  type="button"
                  onClick={() => queueActions.playTracks(recentTracks, index)}
                  className="group hover:bg-background-tertiary focus-visible:outline-primary flex cursor-pointer flex-col rounded-xl bg-transparent p-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98]"
                >
                  <div className="bg-background-tertiary relative aspect-square w-full overflow-hidden rounded-lg">
                    {artworkUrl ? (
                      <img
                        src={artworkUrl}
                        alt={track.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="size-full object-cover"
                      />
                    ) : (
                      <div className="text-foreground-secondary flex size-full items-center justify-center">
                        <Disc3
                          className="size-8 opacity-45"
                          aria-hidden="true"
                        />
                      </div>
                    )}
                    <div className="bg-primary text-primary-foreground absolute right-2 bottom-2 flex size-10 translate-y-2 items-center justify-center rounded-full opacity-0 shadow-md transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0 group-hover:opacity-100">
                      <Play
                        className="ml-0.5 size-3.5 fill-current"
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                  <div className="mt-2.5 min-w-0 px-0.5">
                    <div className="text-foreground line-clamp-1 text-sm font-semibold">
                      {track.title}
                    </div>
                    <div className="text-foreground-secondary mt-0.5 line-clamp-1 text-xs">
                      {track.artists?.[0]?.name}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {displayArtists.length > 0 && (
        <section
          data-testid="dashboard-favorite-artists-shelf"
          className="aurora-reveal flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-3 px-1">
            <h2 className="font-heading text-foreground text-xl leading-7 font-semibold tracking-tight sm:text-2xl sm:leading-8">
              Tus artistas
            </h2>
            <button
              type="button"
              onClick={() => void navigate({ to: '/favorites/artists' })}
              className="text-foreground-secondary hover:text-foreground cursor-pointer text-xs font-semibold transition-colors"
            >
              Ver todos
            </button>
          </div>

          <div className="no-scrollbar flex gap-4 overflow-x-auto px-1 pb-2">
            {displayArtists.map((entry) => {
              const artist = entry.ref;
              const providerId =
                artist.source?.provider ||
                useProvidersStore.getState().getActive('metadata') ||
                'youtube-music';
              const artworkUrl = pickArtwork(artist.artwork, 'cover', 240)?.url;
              return (
                <button
                  key={artist.source?.id || artist.name}
                  type="button"
                  onClick={() =>
                    void navigate({
                      to: '/artist/$providerId/$artistId',
                      params: {
                        providerId,
                        artistId: encodeURIComponent(
                          artist.source?.id || artist.name,
                        ),
                      },
                    })
                  }
                  className="group hover:bg-background-tertiary focus-visible:outline-primary flex w-32 flex-none cursor-pointer flex-col items-center gap-2.5 rounded-xl p-2 text-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98]"
                >
                  <div className="bg-background-tertiary relative size-26 overflow-hidden rounded-full shadow-md">
                    {artworkUrl ? (
                      <img
                        src={artworkUrl}
                        alt={artist.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="size-full object-cover"
                      />
                    ) : (
                      <div className="text-foreground-secondary flex size-full items-center justify-center">
                        <User
                          className="size-8 opacity-50"
                          aria-hidden="true"
                        />
                      </div>
                    )}
                  </div>
                  <div className="w-full min-w-0">
                    <div className="text-foreground truncate text-sm font-semibold">
                      {artist.name}
                    </div>
                    <div className="text-foreground-secondary text-xs">
                      Artista
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
