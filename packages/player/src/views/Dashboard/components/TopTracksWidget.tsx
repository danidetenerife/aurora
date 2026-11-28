import { FC, useMemo } from 'react';

import { useTranslation } from '@aurora/i18n';
import { Loader } from '@aurora/ui';

import { ConnectedTrackTable } from '../../../components/ConnectedTrackTable';
import { MobileTrackPages } from '../../../components/MobileTrackPages';
import { useBlacklist } from '../../../hooks/useBlacklist';
import { isTrackBlacklistedByList } from '../../../services/personalizationEngine';
import { isCapacitorEnvironment } from '../../../services/universalStore';
import { useDashboardTopTracks } from '../hooks/useDashboardData';

export const TopTracksWidget: FC = () => {
  const { t } = useTranslation('dashboard');
  const { data: results, isLoading } = useDashboardTopTracks();
  const blacklist = useBlacklist();

  const tracks = useMemo(
    () =>
      (results?.flatMap((result) => result.items) ?? []).filter(
        (track) => !isTrackBlacklistedByList(track, blacklist),
      ),
    [results, blacklist],
  );

  return (
    <div
      data-testid="dashboard-top-tracks"
      className={
        isCapacitorEnvironment()
          ? 'flex h-full min-h-0 flex-1 flex-col'
          : 'flex flex-col'
      }
    >
      {isCapacitorEnvironment() ? (
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-xl font-bold tracking-tight text-white select-none">
            {t('top-tracks')}
          </h2>
        </div>
      ) : (
        <h2 className="mb-2 text-lg font-semibold">{t('top-tracks')}</h2>
      )}
      {isLoading ? (
        <div className="flex items-center justify-center p-4">
          <Loader data-testid="dashboard-top-tracks-loader" />
        </div>
      ) : isCapacitorEnvironment() ? (
        <MobileTrackPages tracks={tracks} />
      ) : (
        <ConnectedTrackTable
          tracks={tracks}
          features={{ filterable: false, playAll: true, addAllToQueue: true }}
          display={{ displayDuration: false }}
        />
      )}
    </div>
  );
};
