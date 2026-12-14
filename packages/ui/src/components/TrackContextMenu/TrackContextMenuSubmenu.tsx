import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { ChevronRight } from 'lucide-react';
import { FC, ReactNode } from 'react';

import { cn } from '../../utils';

type TrackContextMenuSubmenuProps = {
  children: ReactNode;
};

export const TrackContextMenuSubmenu: FC<TrackContextMenuSubmenuProps> = ({
  children,
}) => <DropdownMenu.Sub>{children}</DropdownMenu.Sub>;

type TrackContextMenuSubmenuTriggerProps = {
  icon?: ReactNode;
  children: ReactNode;
};

export const TrackContextMenuSubmenuTrigger: FC<
  TrackContextMenuSubmenuTriggerProps
> = ({ icon, children }) => (
  <DropdownMenu.SubTrigger
    className={cn(
      'flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors outline-none',
      'data-[highlighted]:text-foreground data-[highlighted]:bg-background-input',
    )}
    onClick={(event) => event.stopPropagation()}
    onPointerDown={(event) => event.stopPropagation()}
    data-testid="submenu-trigger"
  >
    <span className="flex items-center gap-3">
      <span className="text-foreground-secondary shrink-0">{icon}</span>
      <span>{children}</span>
    </span>
    <ChevronRight size={14} className="text-foreground-secondary" />
  </DropdownMenu.SubTrigger>
);

type TrackContextMenuSubmenuContentProps = {
  children: ReactNode;
};

export const TrackContextMenuSubmenuContent: FC<
  TrackContextMenuSubmenuContentProps
> = ({ children }) => (
  <DropdownMenu.Portal>
    <DropdownMenu.SubContent
      className="data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 bg-background-tertiary border-border z-50 w-52 overflow-hidden rounded-xl border p-1 shadow-lg outline-none"
      sideOffset={4}
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.stopPropagation()}
      data-testid="submenu-content"
    >
      {children}
    </DropdownMenu.SubContent>
  </DropdownMenu.Portal>
);
