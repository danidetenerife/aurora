import { ListPlus, Play } from 'lucide-react';
import { FC, useMemo } from 'react';

import { useTranslation } from '@aurora/i18n';

import { MobileTrackPages } from '../../../components/MobileTrackPages';
import { useBlacklist } from '../../../hooks/useBlacklist';
import { useQueueActions } from '../../../hooks/useQueueActions';
import { isTrackBlacklistedByList } from '../../../services/personalizationEngine';
import { isCapacitorEnvironment } from '../../../services/universalStore';
import { useDashboardTopTracks } from '../hooks/useDashboardData';
import { TrackGridSkeleton } from './DashboardSkeleton';
import { DashboardTrackGrid } from './DashboardTrackGrid';

export const TopTracksWidget: FC = () => {
  const { t } = useTranslation('dashboard');
  const { data: results, isLoading } = useDashboardTopTracks();
  const blacklist = useBlacklist();
  const queueActions = useQueueActions();

  const tracks = useMemo(
    () =>
      (results?.flatMap((result) => result.items) ?? []).filter(
        (track) => !isTrackBlacklistedByList(track, blacklist),
      ),
    [results, blacklist],
  );

  if (!isLoading && tracks.length === 0) {
    return null;
  }

  return (
    <section
      data-testid="dashboard-top-tracks"
      className={
        isCapacitorEnvironment()
          ? 'flex h-full min-h-0 flex-1 flex-col gap-3'
          : 'aurora-reveal flex flex-col gap-4'
      }
    >
      <div className="flex items-center justify-between gap-3 px-1">
        <h2 className="font-heading text-foreground text-xl leading-7 font-semibold tracking-tight select-none sm:text-2xl sm:leading-8">
          {t('top-tracks')}
        </h2>

        {!isCapacitorEnvironment() && tracks.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => queueActions.playTracks(tracks, 0)}
              className="text-foreground hover:bg-background-tertiary focus-visible:outline-primary inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.05] px-3.5 py-1.5 text-xs leading-4 font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.97]"
            >
              <Play className="size-3 fill-current" aria-hidden="true" />
              <span>Reproducir</span>
            </button>
            <button
              type="button"
              onClick={() => queueActions.addToQueue(tracks)}
              aria-label="Añadir a la cola"
              className="text-foreground-secondary hover:bg-background-tertiary hover:text-foreground focus-visible:outline-primary inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
            >
              <ListPlus className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {isLoading ? (
        <div data-testid="dashboard-top-tracks-loader">
          <TrackGridSkeleton
            count={isCapacitorEnvironment() ? 4 : 6}
            variant="list"
          />
        </div>
      ) : isCapacitorEnvironment() ? (
        <MobileTrackPages tracks={tracks} variant="queue" />
      ) : (
        <DashboardTrackGrid
          tracks={tracks.slice(0, 12)}
          playbackTracks={tracks}
          layout="chart"
        />
      )}
    </section>
  );
};
