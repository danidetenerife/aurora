import { Link, useRouterState } from '@tanstack/react-router';
import {
  HeartIcon,
  HomeIcon,
  ListMusicIcon,
  ListOrdered,
  SettingsIcon,
} from 'lucide-react';
import { FC } from 'react';

import { cn } from '@aurora/ui';

import { isCapacitorEnvironment } from '../services/universalStore';
import { useLayoutStore } from '../stores/layoutStore';
import { useSettingsModalStore } from '../stores/settingsModalStore';

export const ConnectedMobileNav: FC = () => {
  const openSettings = useSettingsModalStore((state) => state.open);
  const rightSidebar = useLayoutStore((state) => state.rightSidebar);
  const toggleRightSidebar = useLayoutStore(
    (state) => state.toggleRightSidebar,
  );
  const routerState = useRouterState();
  const currentPath = routerState.location.pathname;

  const isQueueOpen = isCapacitorEnvironment() && !rightSidebar.isCollapsed;

  const navItems = [
    {
      to: '/dashboard',
      icon: <HomeIcon className="size-6" />,
      label: 'Inicio',
      isActive:
        !isQueueOpen && (currentPath === '/dashboard' || currentPath === '/'),
    },
    {
      to: '/favorites/tracks',
      icon: <HeartIcon className="size-6" />,
      label: 'Favoritos',
      isActive: !isQueueOpen && currentPath.startsWith('/favorites/'),
    },
    {
      to: '/playlists',
      icon: <ListMusicIcon className="size-6" />,
      label: 'Listas',
      isActive: !isQueueOpen && currentPath.startsWith('/playlists'),
    },
  ];

  return (
    <nav className="aurora-mobile-nav bg-background-secondary border-border z-50 flex shrink-0 items-center justify-around border-t-(length:--border-width) select-none md:hidden">
      {navItems.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          onClick={() => {
            if (isQueueOpen) {
              toggleRightSidebar();
            }
          }}
          aria-current={item.isActive ? 'page' : undefined}
          className={cn(
            'flex flex-1 flex-col items-center justify-center gap-1 rounded-xl py-1 font-medium transition-all',
            item.isActive
              ? 'text-primary scale-105 font-bold'
              : 'text-foreground-secondary hover:text-foreground active:scale-95',
          )}
        >
          {item.icon}
          <span className="text-center text-[11px] leading-tight whitespace-nowrap sm:text-xs">
            {item.label}
          </span>
        </Link>
      ))}

      <button
        onClick={toggleRightSidebar}
        className={cn(
          'flex flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl py-1 font-medium transition-colors active:scale-95',
          isQueueOpen
            ? 'text-primary font-semibold'
            : 'text-foreground-secondary hover:text-foreground',
        )}
      >
        <ListOrdered className="size-6" />
        <span className="text-center text-[11px] leading-tight whitespace-nowrap sm:text-xs">
          Cola
        </span>
      </button>

      <button
        onClick={() => openSettings()}
        className="text-foreground-secondary hover:text-foreground flex flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl py-1 font-medium transition-all active:scale-95"
      >
        <SettingsIcon className="size-6" />
        <span className="text-center text-[11px] leading-tight whitespace-nowrap sm:text-xs">
          Ajustes
        </span>
      </button>
    </nav>
  );
};
