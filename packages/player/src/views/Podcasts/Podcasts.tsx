import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Heart, Mic2 } from 'lucide-react';
import { FC, useEffect, useState } from 'react';

import { useTranslation } from '@aurora/i18n';
import type { PodcastRef } from '@aurora/model';
import { Button, ViewShell } from '@aurora/ui';

import { podcastService } from '../../services/podcastService';
import { usePodcastStore } from '../../stores/podcastStore';

const PodcastCardSkeleton: FC = () => (
  <div
    data-testid="podcast-card-skeleton"
    className="bg-card/80 flex min-w-0 animate-pulse items-center gap-3.5 rounded-2xl border border-white/[0.06] p-3"
  >
    <div className="size-16 shrink-0 rounded-xl bg-white/[0.08]" />
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <div className="h-4 w-3/4 rounded-md bg-white/[0.08]" />
      <div className="h-3 w-1/2 rounded-md bg-white/[0.06]" />
    </div>
  </div>
);

const PodcastCardCover: FC<{ src?: string }> = ({ src }) => {
  const [hasError, setHasError] = useState(false);

  if (src && !hasError) {
    return (
      <img
        src={src}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className="size-16 shrink-0 rounded-xl object-cover ring-1 ring-white/[0.08] transition-transform duration-300 group-hover:scale-[1.04]"
      />
    );
  }

  return (
    <div className="bg-background-tertiary flex size-16 shrink-0 items-center justify-center rounded-xl border border-white/[0.08]">
      <Mic2 className="text-foreground-secondary size-7 opacity-50" />
    </div>
  );
};

export const Podcasts: FC = () => {
  const { t } = useTranslation('podcastBrowser');
  const navigate = useNavigate();
  const { favorites, load, toggleFavorite } = usePodcastStore();

  const {
    data: catalog = [],
    isLoading,
    isError,
    refetch,
  } = useQuery<PodcastRef[]>({
    queryKey: ['featured-podcasts'],
    queryFn: async () => {
      const results = await podcastService.getFeaturedPodcasts();
      return results.map((item) => ({
        id: item.id,
        name: item.name,
        publisher: item.publisher,
        artworkUrl: item.artwork,
        sourceUrl: item.id.startsWith('http')
          ? item.id
          : `https://music.youtube.com/browse/${item.id}`,
      }));
    },
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    void load();
  }, [load]);

  const handleOpenPodcast = (podcast: PodcastRef) => {
    void navigate({
      to: '/podcast/$podcastId',
      params: { podcastId: podcast.id },
    });
  };

  const renderShow = (podcast: PodcastRef) => {
    const favorite = favorites.some((item) => item.id === podcast.id);
    const coverArt = podcast.artworkUrl;

    return (
      <div
        key={podcast.id}
        data-testid="podcast-card"
        className="group bg-card/85 hover:bg-background-tertiary/90 flex min-w-0 items-center gap-3 rounded-2xl border border-white/[0.06] p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-white/[0.14] hover:shadow-[0_14px_30px_-14px_rgba(0,0,0,0.65)]"
      >
        <button
          aria-label={t('open', { name: podcast.name })}
          onClick={() => handleOpenPodcast(podcast)}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3.5 text-left"
        >
          <PodcastCardCover src={coverArt} />
          <span className="min-w-0 flex-1">
            <strong className="text-foreground line-clamp-2 block text-sm leading-snug font-semibold break-words whitespace-normal">
              {podcast.name}
            </strong>
            <span className="text-foreground-secondary mt-0.5 line-clamp-1 block text-xs break-words whitespace-normal">
              {podcast.publisher}
            </span>
          </span>
        </button>
        <button
          className="hover:text-accent-red flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/[0.06]"
          aria-label={t(favorite ? 'removeFavorite' : 'addFavorite')}
          onClick={() => void toggleFavorite(podcast)}
        >
          <Heart
            size={18}
            className={
              favorite
                ? 'text-accent-red fill-accent-red'
                : 'text-foreground-secondary'
            }
          />
        </button>
      </div>
    );
  };

  return (
    <ViewShell data-testid="podcasts-view" title="Podcasts">
      <section className="@container flex w-full min-w-0 flex-col gap-6 pb-12">
        {favorites.length > 0 && (
          <div className="flex flex-col gap-3">
            <h2 className="font-heading text-foreground text-xl font-semibold tracking-tight">
              {t('favorites')}
            </h2>
            <div className="grid grid-cols-1 gap-3 @[620px]:grid-cols-2 @[980px]:grid-cols-3">
              {favorites.map(renderShow)}
            </div>
          </div>
        )}
        <div className="flex flex-col gap-3">
          <h2 className="font-heading text-foreground text-xl font-semibold tracking-tight">
            {t('available')}
          </h2>
          {isLoading && (
            <div className="grid grid-cols-1 gap-3 @[620px]:grid-cols-2 @[980px]:grid-cols-3">
              {Array.from({ length: 6 }, (_, index) => (
                <PodcastCardSkeleton key={`skeleton-${index}`} />
              ))}
            </div>
          )}
          {isError && (
            <div className="bg-card/80 flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl border border-white/[0.07] py-12 text-center">
              <p className="text-accent-red text-sm font-medium">
                {t('loadError', { defaultValue: 'Unable to load podcasts' })}
              </p>
              <Button
                variant="default"
                className="rounded-full"
                onClick={() => void refetch()}
              >
                {t('retry', { defaultValue: 'Retry' })}
              </Button>
            </div>
          )}
          {!isLoading && !isError && catalog.length === 0 && (
            <div
              data-testid="empty-state"
              className="text-foreground-secondary bg-card/70 rounded-2xl border border-white/[0.06] py-12 text-center text-sm"
            >
              {t('empty', { defaultValue: 'No podcasts found' })}
            </div>
          )}
          {!isLoading && !isError && catalog.length > 0 && (
            <div className="grid grid-cols-1 gap-3 @[620px]:grid-cols-2 @[980px]:grid-cols-3">
              {catalog.map(renderShow)}
            </div>
          )}
        </div>
      </section>
    </ViewShell>
  );
};
