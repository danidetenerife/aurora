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
    <nav className="aurora-mobile-nav bg-background border-border z-50 flex shrink-0 items-center justify-around border-t select-none md:hidden">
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
            'flex flex-1 flex-col items-center justify-center gap-1 rounded-xl py-1 font-medium transition-colors',
            item.isActive
              ? 'text-foreground font-semibold'
              : 'text-foreground-secondary hover:text-foreground',
          )}
        >
          {item.icon}
          <span className="text-center text-xs leading-tight whitespace-nowrap">
            {item.label}
          </span>
        </Link>
      ))}

      <button
        onClick={toggleRightSidebar}
        className={cn(
          'flex flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl py-1 font-medium transition-colors',
          isQueueOpen
            ? 'text-foreground font-semibold'
            : 'text-foreground-secondary hover:text-foreground',
        )}
      >
        <ListOrdered className="size-6" />
        <span className="text-center text-xs leading-tight whitespace-nowrap">
          Cola
        </span>
      </button>

      <button
        onClick={() => openSettings()}
        className="text-foreground-secondary hover:text-foreground flex flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl py-1 font-medium transition-colors"
      >
        <SettingsIcon className="size-6" />
        <span className="text-center text-xs leading-tight whitespace-nowrap">
          Ajustes
        </span>
      </button>
    </nav>
  );
};
