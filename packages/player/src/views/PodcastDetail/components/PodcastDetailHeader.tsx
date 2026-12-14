import { useNavigate } from '@tanstack/react-router';
import { ArrowLeft, Heart, Mic2, Play } from 'lucide-react';
import { useState, type FC } from 'react';

import { useTranslation } from '@aurora/i18n';
import { Button, StatChip } from '@aurora/ui';

import type { PodcastDetail } from '../../../services/podcastService';
import { usePodcastStore } from '../../../stores/podcastStore';
import { useQueueStore } from '../../../stores/queueStore';

type PodcastDetailHeaderProps = {
  podcast: PodcastDetail;
};

export const PodcastDetailHeader: FC<PodcastDetailHeaderProps> = ({
  podcast,
}) => {
  const { t } = useTranslation(['podcastBrowser', 'common']);
  const navigate = useNavigate();
  const { favorites, toggleFavorite } = usePodcastStore();

  const isFavorite = favorites.some((item) => item.id === podcast.id);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const primaryUrl = podcast.artwork;
  const episodeFallback = podcast.episodes?.[0]?.artwork?.items?.[0]?.url;
  const coverUrl =
    primaryUrl && !failedUrls[primaryUrl]
      ? primaryUrl
      : episodeFallback && !failedUrls[episodeFallback]
        ? episodeFallback
        : null;

  const handleToggleFavorite = () => {
    void toggleFavorite({
      id: podcast.id,
      name: podcast.title,
      publisher: podcast.publisher,
      sourceUrl: podcast.id,
      artworkUrl: podcast.artwork,
    });
  };

  const handlePlayLatest = () => {
    if (podcast.episodes.length === 0) {
      return;
    }
    useQueueStore.getState().playTracks(podcast.episodes, 0);
  };

  return (
    <div className="aurora-hero-stage bg-background-tertiary relative mx-3 mt-3 flex flex-col gap-5 overflow-hidden rounded-2xl p-5 sm:mx-6 sm:mt-6 sm:gap-6 sm:p-7 md:flex-row md:items-end">
      <button
        type="button"
        data-testid="podcast-back-button"
        onClick={() => {
          if (window.history.length > 1) {
            window.history.back();
          } else {
            void navigate({ to: '/podcasts' });
          }
        }}
        className="bg-background-input text-foreground hover:bg-border-input absolute top-4 left-4 z-20 flex size-9 cursor-pointer items-center justify-center rounded-full transition-colors"
        aria-label={t('podcastBrowser:back')}
      >
        <ArrowLeft size={17} />
      </button>

      <button
        type="button"
        data-testid="podcast-favorite-button"
        onClick={handleToggleFavorite}
        className="bg-background-input text-foreground hover:bg-border-input absolute top-4 right-4 z-20 flex size-9 cursor-pointer items-center justify-center rounded-full transition-colors"
        aria-label={t(
          isFavorite
            ? 'podcastBrowser:removeFavorite'
            : 'podcastBrowser:addFavorite',
        )}
      >
        <Heart
          size={17}
          className={
            isFavorite ? 'text-accent-red fill-accent-red' : 'text-foreground'
          }
        />
      </button>

      <div className="relative z-10 flex shrink-0 justify-center pt-10 sm:pt-0">
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={podcast.title}
            referrerPolicy="no-referrer"
            onError={() => {
              setFailedUrls((prev) => ({ ...prev, [coverUrl]: true }));
            }}
            className="size-32 rounded-xl object-cover shadow-lg sm:size-48 md:size-54"
          />
        ) : (
          <div className="bg-background-input text-foreground-secondary flex size-32 items-center justify-center rounded-xl sm:size-48 md:size-54">
            <Mic2 size={40} className="opacity-50" />
          </div>
        )}
      </div>

      <div className="relative z-10 flex min-w-0 flex-1 flex-col justify-between gap-4">
        <div className="flex flex-col gap-2">
          <span className="bg-background-input text-foreground-secondary inline-flex w-fit items-center rounded-full px-3 py-0.5 text-xs font-semibold">
            {podcast.source === 'youtube-music'
              ? 'YouTube Music Podcast'
              : 'Podcast'}
          </span>
          <h1 className="aurora-hero-heading font-heading text-2xl leading-tight font-bold tracking-tight break-words sm:text-4xl">
            {podcast.title}
          </h1>
          <p className="text-foreground text-sm font-medium break-words sm:text-base">
            {podcast.publisher}
          </p>
          {podcast.description && (
            <p className="text-foreground-secondary line-clamp-3 max-w-2xl text-xs leading-relaxed break-words whitespace-pre-line sm:text-sm">
              {podcast.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {podcast.episodes.length > 0 && (
            <Button
              type="button"
              variant="default"
              data-testid="podcast-play-button"
              className="flex cursor-pointer items-center gap-2 rounded-full px-5"
              onClick={handlePlayLatest}
            >
              <Play size={16} fill="currentColor" />
              <span>{t('podcastBrowser:playLatest')}</span>
            </Button>
          )}

          <StatChip
            value={podcast.episodes.length}
            label={t('common:misc.episodes', { defaultValue: 'Episodios' })}
          />
        </div>
      </div>
    </div>
  );
};
