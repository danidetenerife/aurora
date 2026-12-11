import { createRootRoute, Outlet } from '@tanstack/react-router';
import {
  CableIcon,
  ChevronDown,
  Disc3Icon,
  HeartIcon,
  HistoryIcon,
  HomeIcon,
  ListMusicIcon,
  Mic2Icon,
  SettingsIcon,
  UserIcon,
  X,
} from 'lucide-react';
import { lazy, Suspense, useEffect } from 'react';

import { useTranslation } from '@aurora/i18n';
import {
  PlayerShell,
  PlayerWorkspace,
  SidebarNavigation,
  SidebarNavigationItem,
  Toaster,
} from '@aurora/ui';

import { ConnectedMobileNav } from '../components/ConnectedMobileNav';
import { ConnectedPlayerBar } from '../components/ConnectedPlayerBar';
import { MobileExpandedPlayer } from '../components/ConnectedPlayerBar/MobileExpandedPlayer';
import {
  ConnectedQueuePanel,
  QueueHeaderActions,
} from '../components/ConnectedQueuePanel';
import { ConnectedSettingsModal } from '../components/ConnectedSettingsModal';
import { ConnectedTitleBar } from '../components/ConnectedTitleBar';
import { ConnectedTopBar } from '../components/ConnectedTopBar';
import { FlatpakWarningBanner } from '../components/FlatpakWarningBanner';
import { MobileAccountSheet } from '../components/MobileAccountSheet';
import { MobileNotificationsSheet } from '../components/MobileNotificationsSheet';
import { MobileTrackContextMenuSheet } from '../components/MobileTrackContextMenuSheet';
import { SoundProvider } from '../components/SoundProvider';
import { StreamResolver } from '../components/StreamResolver';
import { isGoogleTVEnvironment } from '../services/tvDetection';
import {
  isCapacitorEnvironment,
  isTauriEnvironment,
} from '../services/universalStore';
import { useAccountModalStore } from '../stores/accountModalStore';
import { useLayoutStore } from '../stores/layoutStore';
import { useMobilePlayerStore } from '../stores/mobilePlayerStore';
import { useNotificationStore } from '../stores/notificationStore';
import { useQueueStore } from '../stores/queueStore';
import { useSettingsModalStore } from '../stores/settingsModalStore';
import { useStartupStore } from '../stores/startupStore';
import { useUpdaterStore } from '../stores/updaterStore';

import '../styles/workspace.css';
import '../styles/mobile-dashboard.css';

const MOBILE_UPDATE_INTERVAL_MS = 60 * 60 * 1000;

const LazyTvShell = lazy(() =>
  import('../components/TvShell').then((mod) => ({ default: mod.TvShell })),
);

const DesktopMobileRootComponent = () => {
  const { t } = useTranslation('navigation');
  const { t: tPrefs } = useTranslation('preferences');
  const isTauri = isTauriEnvironment();
  const {
    leftSidebar,
    rightSidebar,
    toggleLeftSidebar,
    toggleRightSidebar,
    setLeftSidebarWidth,
    setRightSidebarWidth,
  } = useLayoutStore();
  const openSettings = useSettingsModalStore((state) => state.open);
  const isStartingUp = useStartupStore((state) => state.isStartingUp);
  const queueCount = useQueueStore((state) => state.items.length);
  useEffect(() => {
    const handleBack = (event: Event) => {
      if (useMobilePlayerStore.getState().activeContextTrack) {
        useMobilePlayerStore.getState().closeContextMenu();
        event.preventDefault();
        return;
      }
      if (useSettingsModalStore.getState().isOpen) {
        useSettingsModalStore.getState().close();
        event.preventDefault();
        return;
      }
      if (useAccountModalStore.getState().isOpen) {
        useAccountModalStore.getState().close();
        event.preventDefault();
        return;
      }
      if (useNotificationStore.getState().isOpen) {
        useNotificationStore.getState().close();
        event.preventDefault();
        return;
      }
      if (useMobilePlayerStore.getState().isExpanded) {
        useMobilePlayerStore.getState().closeExpanded();
        event.preventDefault();
        return;
      }
      if (
        isCapacitorEnvironment() &&
        !useLayoutStore.getState().rightSidebar.isCollapsed
      ) {
        useLayoutStore.getState().toggleRightSidebar();
        event.preventDefault();
        return;
      }
      if (
        window.location.pathname !== '/dashboard' &&
        window.location.pathname !== '/'
      ) {
        window.history.back();
        event.preventDefault();
      }
    };
    window.addEventListener('tv:back', handleBack);
    return () => window.removeEventListener('tv:back', handleBack);
  }, []);
  useEffect(() => {
    if (!isCapacitorEnvironment() || isStartingUp) {
      return;
    }
    const checkForUpdate = () => {
      const updater = useUpdaterStore.getState();
      if (
        !updater.lastChecked ||
        Date.now() - updater.lastChecked.getTime() >= MOBILE_UPDATE_INTERVAL_MS
      ) {
        void updater.checkForUpdate();
      }
    };
    const timer = window.setInterval(checkForUpdate, MOBILE_UPDATE_INTERVAL_MS);
    window.addEventListener('focus', checkForUpdate);
    window.addEventListener('online', checkForUpdate);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', checkForUpdate);
      window.removeEventListener('online', checkForUpdate);
    };
  }, [isStartingUp]);
  return (
    <PlayerShell
      className="aurora-workspace"
      data-native-mobile={isCapacitorEnvironment() || undefined}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="aurora-header shrink-0 pt-7 sm:pt-0">
        {isTauri && <ConnectedTitleBar />}
        {isTauri && <FlatpakWarningBanner />}
        <ConnectedTopBar />
      </div>
      {!isStartingUp && <StreamResolver />}
      <SoundProvider>
        <PlayerWorkspace>
          <PlayerWorkspace.LeftSidebar
            className="hidden md:flex"
            width={leftSidebar.width}
            isCollapsed={leftSidebar.isCollapsed}
            onWidthChange={setLeftSidebarWidth}
            onToggle={toggleLeftSidebar}
            headerTitle={
              <span className="text-foreground-secondary text-xs font-semibold tracking-wide">
                Tu espacio
              </span>
            }
          >
            <SidebarNavigation isCompact={leftSidebar.isCollapsed}>
              <div className="flex flex-1 flex-col gap-4 overflow-y-auto pr-0.5">
                <div className="flex flex-col gap-1">
                  {!leftSidebar.isCollapsed && (
                    <span className="text-foreground-secondary/75 px-2.5 pb-1 text-[11px] font-semibold">
                      Descubrir
                    </span>
                  )}
                  <SidebarNavigationItem
                    to="/dashboard"
                    icon={<HomeIcon size={18} />}
                    label={t('dashboard')}
                  />
                  <SidebarNavigationItem
                    to="/podcasts"
                    icon={<Mic2Icon size={18} />}
                    label="Podcasts"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  {!leftSidebar.isCollapsed && (
                    <span className="text-foreground-secondary/75 px-2.5 pb-1 text-[11px] font-semibold">
                      Biblioteca
                    </span>
                  )}
                  <SidebarNavigationItem
                    to="/favorites/tracks"
                    icon={<HeartIcon size={18} />}
                    label={t('favoriteTracks')}
                  />
                  <SidebarNavigationItem
                    to="/favorites/albums"
                    icon={<Disc3Icon size={18} />}
                    label={t('favoriteAlbums')}
                  />
                  <SidebarNavigationItem
                    to="/favorites/artists"
                    icon={<UserIcon size={18} />}
                    label={t('favoriteArtists')}
                  />
                  <SidebarNavigationItem
                    to="/playlists"
                    icon={<ListMusicIcon size={18} />}
                    label={t('playlists')}
                  />
                  <SidebarNavigationItem
                    to="/history"
                    icon={<HistoryIcon size={18} />}
                    label={t('history')}
                  />
                </div>
              </div>

              <div className="mt-2 flex flex-col gap-1 border-t border-white/[0.06] pt-2.5">
                <SidebarNavigationItem
                  to="/sources"
                  icon={<CableIcon size={18} />}
                  label={t('sources')}
                />
                <SidebarNavigationItem
                  icon={<SettingsIcon size={18} />}
                  label={tPrefs('title')}
                  onClick={() => openSettings()}
                />
              </div>
            </SidebarNavigation>
          </PlayerWorkspace.LeftSidebar>

          <PlayerWorkspace.Main className="aurora-content w-full min-w-0">
            <Outlet />
          </PlayerWorkspace.Main>

          <PlayerWorkspace.RightSidebar
            className="hidden md:flex"
            width={rightSidebar.width}
            isCollapsed={rightSidebar.isCollapsed}
            onWidthChange={setRightSidebarWidth}
            onToggle={toggleRightSidebar}
            headerTitle={
              <div className="flex items-center gap-2">
                <span className="text-foreground text-sm font-semibold">
                  {t('queue', { defaultValue: 'Cola' })}
                </span>
                {queueCount > 0 && (
                  <span className="bg-background-tertiary text-foreground-secondary rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums">
                    {queueCount}
                  </span>
                )}
              </div>
            }
            headerActions={<QueueHeaderActions />}
          >
            {!isCapacitorEnvironment() && (
              <ConnectedQueuePanel isCollapsed={rightSidebar.isCollapsed} />
            )}
          </PlayerWorkspace.RightSidebar>

          {isCapacitorEnvironment() && !rightSidebar.isCollapsed && (
            <div className="bg-background absolute inset-0 z-40 flex flex-col md:hidden">
              <div className="border-border flex shrink-0 items-center justify-between border-b px-4 py-2">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    className="border-border text-foreground hover:bg-background-secondary cursor-pointer rounded-xl border p-2 transition-all active:scale-95"
                    onClick={toggleRightSidebar}
                    data-testid="mobile-queue-chevron-close"
                    aria-label="Cerrar cola"
                  >
                    <ChevronDown className="size-5" />
                  </button>
                  <h2 className="text-lg font-bold">
                    {t('queue', { defaultValue: 'Cola' })}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <QueueHeaderActions />
                  <button
                    type="button"
                    className="border-border text-foreground hover:bg-background-secondary cursor-pointer rounded-xl border p-2 transition-all active:scale-95"
                    onClick={toggleRightSidebar}
                    data-testid="mobile-queue-close"
                    aria-label="Cerrar cola"
                  >
                    <X className="size-5" />
                  </button>
                </div>
              </div>
              <div className="min-h-0 flex-1">
                <ConnectedQueuePanel />
              </div>
            </div>
          )}
        </PlayerWorkspace>
      </SoundProvider>

      <div className="flex shrink-0 flex-col">
        <ConnectedPlayerBar />
        <ConnectedMobileNav />
      </div>
      <Toaster
        position={isTauri ? 'bottom-right' : 'top-center'}
        mobileOffset={{ top: '64px', bottom: '120px' }}
      />
      <ConnectedSettingsModal />
      <MobileNotificationsSheet />
      <MobileAccountSheet />
      <MobileExpandedPlayer />
      <MobileTrackContextMenuSheet />
    </PlayerShell>
  );
};

const RootComponent = () => {
  if (isGoogleTVEnvironment()) {
    return (
      <Suspense fallback={null}>
        <LazyTvShell />
      </Suspense>
    );
  }
  return <DesktopMobileRootComponent />;
};

export const Route = createRootRoute({
  component: RootComponent,
});
