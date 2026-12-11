import {
  useCanGoBack,
  useRouter,
  useRouterState,
} from '@tanstack/react-router';
import { Bell, ChevronLeft } from 'lucide-react';
import { FC } from 'react';

import { TopBar, TopBarLogo, TopBarNavigation } from '@aurora/ui';

import AuroraWavesLogo from '../assets/logo-icon-waves.png';
import { useCanGoForward } from '../hooks/useCanGoForward';
import { isCapacitorEnvironment } from '../services/universalStore';
import { useAccountModalStore } from '../stores/accountModalStore';
import { useNotificationStore } from '../stores/notificationStore';
import { SearchBox } from './SearchBox';
import { UpdateBadge } from './UpdateBadge';

export const ConnectedTopBar: FC = () => {
  const router = useRouter();
  const routerState = useRouterState();
  const canGoBack = useCanGoBack();
  const canGoForward = useCanGoForward();
  const openNotifications = useNotificationStore((state) => state.open);
  const unreadNotifications = useNotificationStore((state) =>
    state.notifications.some((notif) => !notif.isRead),
  );
  const openAccount = useAccountModalStore((state) => state.open);
  const userName = useAccountModalStore((state) => state.userName);

  const currentPath = routerState.location.pathname;
  const isRootTab =
    currentPath === '/dashboard' ||
    currentPath === '/' ||
    currentPath.startsWith('/favorites/') ||
    currentPath === '/playlists';
  const showBackButton = canGoBack && !isRootTab;

  if (isCapacitorEnvironment()) {
    return (
      <TopBar draggable={false} className="aurora-apk-topbar">
        <div className="flex min-w-0 items-center justify-between gap-3 py-1">
          <div className="flex min-w-0 items-center gap-2.5">
            {showBackButton && (
              <button
                type="button"
                onClick={() => router.history.back()}
                className="bg-background-tertiary text-foreground hover:bg-border flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98]"
                aria-label="Volver"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}
            <div className="bg-card border-border flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border p-1.5">
              <img
                src={AuroraWavesLogo}
                alt="Aurora"
                className="h-full w-full object-contain"
              />
            </div>
            <span className="font-heading text-foreground text-xl font-semibold tracking-tight select-none">
              Aurora
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openNotifications}
              data-testid="topbar-notifications-button"
              className="text-foreground-secondary hover:bg-background-tertiary hover:text-foreground relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98]"
              aria-label="Notificaciones"
            >
              <Bell className="pointer-events-none h-5 w-5" />
              {unreadNotifications && (
                <span
                  aria-hidden="true"
                  className="bg-primary ring-background-secondary pointer-events-none absolute top-1.5 right-1.5 flex h-2 w-2 rounded-full ring-2"
                />
              )}
            </button>
            <button
              type="button"
              onClick={openAccount}
              data-testid="topbar-account-button"
              className="bg-background-tertiary border-border text-foreground hover:bg-border flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border text-xs font-semibold transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98]"
              aria-label="Cuenta y perfil"
            >
              {userName.charAt(0).toUpperCase()}
            </button>
            <UpdateBadge />
          </div>
        </div>
        <SearchBox />
      </TopBar>
    );
  }

  return (
    <TopBar draggable={false} className="aurora-topbar">
      <div className="flex flex-row items-center gap-3.5">
        <div className="flex items-center gap-2.5">
          <div className="bg-card relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] p-1.5 shadow-[0_0_24px_rgba(20,216,163,0.14)]">
            <TopBarLogo className="ml-0 h-5 w-5" />
          </div>
          <span className="font-heading text-foreground hidden text-lg font-semibold tracking-tight select-none sm:inline">
            Aurora
          </span>
        </div>
        <TopBarNavigation
          onBack={() => router.history.back()}
          onForward={() => router.history.forward()}
          canGoBack={canGoBack}
          canGoForward={canGoForward}
        />
        <UpdateBadge />
      </div>
      <SearchBox />
      <div className="flex flex-row items-center justify-end gap-2">
        <button
          type="button"
          onClick={openNotifications}
          data-testid="desktop-notifications-button"
          className="text-foreground-secondary hover:bg-background-tertiary hover:text-foreground relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/[0.06] bg-white/[0.03] transition-colors duration-200 active:scale-[0.97]"
          aria-label="Notificaciones"
        >
          <Bell className="pointer-events-none h-4 w-4" />
          {unreadNotifications && (
            <span
              aria-hidden="true"
              className="bg-primary ring-background pointer-events-none absolute top-2 right-2 flex h-2 w-2 rounded-full ring-2"
            />
          )}
        </button>
        <button
          type="button"
          onClick={openAccount}
          data-testid="desktop-account-button"
          className="bg-card text-foreground hover:bg-background-tertiary flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/[0.1] text-xs font-semibold transition-colors duration-200 active:scale-[0.97]"
          aria-label="Cuenta y perfil"
        >
          {userName.charAt(0).toUpperCase()}
        </button>
      </div>
    </TopBar>
  );
};
