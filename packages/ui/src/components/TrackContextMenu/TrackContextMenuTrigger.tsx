import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { FC, ReactNode } from 'react';

import { useTrackContextMenuRoot } from './TrackContextMenuRoot';

type TrackContextMenuTriggerProps = {
  children: ReactNode;
};

export const TrackContextMenuTrigger: FC<TrackContextMenuTriggerProps> = ({
  children,
}) => {
  const rootContext = useTrackContextMenuRoot();

  return (
    <DropdownMenu.Trigger
      asChild
      onClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        rootContext?.setOpen(true);
      }}
    >
      {children}
    </DropdownMenu.Trigger>
  );
};
