import { FC, useCallback, useMemo, useState } from 'react';

import { useTranslation } from '@aurora/i18n';
import type { Track } from '@aurora/model';
import type { DashboardProvider } from '@aurora/plugin-sdk';
import { ViewShell } from '@aurora/ui';

import { useProviders } from '../../hooks/useProviders';
import { useQueueActions } from '../../hooks/useQueueActions';
import type { GenreScore } from '../../services/personalizationEngine';
import { isCapacitorEnvironment } from '../../services/universalStore';
import { useStartupStore } from '../../stores/startupStore';
import { DashboardEmptyState } from './components/DashboardEmptyState';
import {
  DashboardHero,
  type DesktopFilterTab,
} from './components/DashboardHero';
import { DashboardLibraryShelves } from './components/DashboardLibraryShelves';
import { DashboardStartupSkeleton } from './components/DashboardSkeleton';
import { PersonalizedMixWidget } from './components/PersonalizedMixWidget';
import { QuickAccessWidget } from './components/QuickAccessWidget';
import { DASHBOARD_WIDGETS } from './dashboardWidgets';

const getMobileGreetingKey = (): 'morning' | 'afternoon' | 'evening' => {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 13) {
    return 'morning';
  }
  if (hour >= 13 && hour < 20) {
    return 'afternoon';
  }
  return 'evening';
};

const DashboardContent: FC<{ isStartingUp: boolean }> = ({ isStartingUp }) => {
  const { t } = useTranslation('dashboard');
  const queueActions = useQueueActions();
  const [selectedSection, setSelectedSection] = useState('all');
  const [discoveryTracks, setDiscoveryTracks] = useState<Track[]>([]);
  const [topGenres, setTopGenres] = useState<GenreScore[]>([]);
  const [excludeFavorites, setExcludeFavorites] = useState(true);
  const [mixRefreshNonce, setMixRefreshNonce] = useState(0);
  const [isMixRefreshing, setIsMixRefreshing] = useState(false);
  const dashboardProviders = useProviders('dashboard') as DashboardProvider[];
  const metadataProviders = useProviders('metadata');

  const handleTracksReady = useCallback((tracks: Track[]) => {
    setDiscoveryTracks(tracks);
  }, []);

  const handleGenresReady = useCallback((genres: GenreScore[]) => {
    setTopGenres(genres);
  }, []);

  const handleStartDiscovery = useCallback(() => {
    if (discoveryTracks.length > 0) {
      queueActions.playTracks(discoveryTracks, 0);
    }
  }, [discoveryTracks, queueActions]);

  const handleHeroRefresh = useCallback(() => {
    setMixRefreshNonce((previous) => previous + 1);
  }, []);

  const activeCapabilities = useMemo(
    () =>
      new Set(
        dashboardProviders.flatMap((provider) => provider.capabilities ?? []),
      ),
    [dashboardProviders],
  );
  const activeWidgets = useMemo(
    () =>
      DASHBOARD_WIDGETS.filter(
        (widget) =>
          widget.capability !== 'editorialPlaylists' &&
          activeCapabilities.has(widget.capability),
      ),
    [activeCapabilities],
  );

  const desktopFilterTabs = useMemo<DesktopFilterTab[]>(() => {
    const tabs: DesktopFilterTab[] = [{ id: 'all', label: t('all', 'Todo') }];
    if (metadataProviders.length > 0) {
      tabs.push({ id: 'mix', label: 'Descubrimiento' });
    }
    for (const widget of activeWidgets) {
      tabs.push({
        id: widget.capability,
        label: t(
          widget.capability.replace(
            /[A-Z]/g,
            (letter) => `-${letter.toLowerCase()}`,
          ),
        ),
      });
    }
    return tabs;
  }, [metadataProviders.length, activeWidgets, t]);

  if (isStartingUp) {
    return <DashboardStartupSkeleton />;
  }

  if (dashboardProviders.length === 0 && metadataProviders.length === 0) {
    return <DashboardEmptyState />;
  }

  if (isCapacitorEnvironment()) {
    const filterPills = [
      { id: 'all', title: t('all', 'Todo') },
      ...(metadataProviders.length
        ? [
            {
              id: 'mix',
              title: t('personalizedMix.title'),
              content: (
                <PersonalizedMixWidget
                  externalRefreshNonce={mixRefreshNonce}
                  onTracksReady={handleTracksReady}
                  onGenresReady={handleGenresReady}
                  onExcludeFavoritesChange={setExcludeFavorites}
                  onFetchingChange={setIsMixRefreshing}
                />
              ),
            },
          ]
        : []),
      ...activeWidgets.map((widget) => ({
        id: widget.capability,
        title: t(
          widget.capability.replace(
            /[A-Z]/g,
            (letter) => `-${letter.toLowerCase()}`,
          ),
        ),
        content: <widget.component />,
      })),
    ];

    const currentSection =
      filterPills.find((section) => section.id === selectedSection) ??
      filterPills[0];
    const greetingKey = getMobileGreetingKey();

    return (
      <div className="aurora-mobile-dashboard-content flex flex-col gap-4 pt-1">
        <div
          data-testid="mobile-dashboard-greeting"
          className="flex items-center justify-between px-1"
        >
          <h1 className="aurora-hero-heading text-2xl leading-8 font-semibold tracking-tight select-none">
            {t(`greeting.${greetingKey}`, 'Buenas tardes')}
          </h1>
        </div>

        <div
          data-testid="mobile-filter-pills"
          className="no-scrollbar flex shrink-0 items-center gap-2 overflow-x-auto pb-1 select-none"
        >
          {filterPills.map((pill) => {
            const isActive =
              selectedSection === pill.id ||
              (selectedSection === 'all' && pill.id === 'all');
            return (
              <button
                key={pill.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setSelectedSection(pill.id)}
                className={`focus-visible:outline-primary flex-none cursor-pointer rounded-full border px-3.5 py-1.5 text-sm leading-5 font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98] ${
                  isActive
                    ? 'border-foreground bg-foreground text-background font-semibold'
                    : 'bg-card/85 text-foreground hover:bg-background-tertiary border-white/[0.08]'
                }`}
              >
                {pill.title}
              </button>
            );
          })}
        </div>

        <div
          className={
            selectedSection === 'all'
              ? 'aurora-mobile-dashboard-feed flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-0.5 pb-36'
              : 'aurora-mobile-dashboard-single flex min-h-0 flex-1 flex-col overflow-y-auto px-0.5 pb-36'
          }
        >
          {selectedSection === 'all' ? (
            <>
              <QuickAccessWidget />
              {metadataProviders.length > 0 && (
                <PersonalizedMixWidget
                  externalRefreshNonce={mixRefreshNonce}
                  onTracksReady={handleTracksReady}
                  onGenresReady={handleGenresReady}
                  onExcludeFavoritesChange={setExcludeFavorites}
                  onFetchingChange={setIsMixRefreshing}
                />
              )}
              {activeWidgets.map((widget) => {
                const WidgetComponent = widget.component;
                return <WidgetComponent key={widget.capability} />;
              })}
            </>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col">
              {currentSection?.content}
            </div>
          )}
        </div>
      </div>
    );
  }

  const showMix =
    metadataProviders.length > 0 &&
    (selectedSection === 'all' || selectedSection === 'mix');
  const visibleDesktopWidgets =
    selectedSection === 'all'
      ? activeWidgets
      : activeWidgets.filter((widget) => widget.capability === selectedSection);

  return (
    <div className="@container mx-auto flex w-full max-w-[1440px] flex-col gap-10 pb-16">
      <DashboardHero
        discoveryTracks={discoveryTracks}
        topGenres={topGenres}
        excludeFavorites={excludeFavorites}
        canStartDiscovery={discoveryTracks.length > 0}
        onStartDiscovery={handleStartDiscovery}
        onRefreshMix={
          metadataProviders.length > 0 ? handleHeroRefresh : undefined
        }
        isRefreshing={isMixRefreshing}
        filterTabs={desktopFilterTabs}
        selectedTab={selectedSection}
        onSelectTab={setSelectedSection}
      />
      {showMix && (
        <PersonalizedMixWidget
          externalRefreshNonce={mixRefreshNonce}
          onTracksReady={handleTracksReady}
          onGenresReady={handleGenresReady}
          onExcludeFavoritesChange={setExcludeFavorites}
          onFetchingChange={setIsMixRefreshing}
        />
      )}
      {selectedSection === 'all' && <DashboardLibraryShelves />}
      {visibleDesktopWidgets.map((widget) => {
        const WidgetComponent = widget.component;
        return <WidgetComponent key={widget.capability} />;
      })}
    </div>
  );
};

export const Dashboard: FC = () => {
  const isStartingUp = useStartupStore((state) => state.isStartingUp);

  if (isCapacitorEnvironment()) {
    return (
      <div data-testid="dashboard-view" className="aurora-mobile-dashboard">
        <DashboardContent isStartingUp={isStartingUp} />
      </div>
    );
  }

  return (
    <ViewShell data-testid="dashboard-view">
      <DashboardContent isStartingUp={isStartingUp} />
    </ViewShell>
  );
};
