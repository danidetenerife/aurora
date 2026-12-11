import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { FC, ReactNode } from 'react';

type TrackContextMenuContentProps = {
  children: ReactNode;
};

export const TrackContextMenuContent: FC<TrackContextMenuContentProps> = ({
  children,
}) => {
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        align="end"
        sideOffset={4}
        onClick={(event) => event.stopPropagation()}
        onPointerDown={(event) => event.stopPropagation()}
        onContextMenu={(event) => event.stopPropagation()}
        className="data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 z-50 w-58 origin-top-right overflow-hidden rounded-2xl border border-white/[0.1] bg-[#131825]/96 p-1 shadow-[0_18px_46px_rgba(0,0,0,0.72)] backdrop-blur-xl outline-none"
      >
        {children}
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  );
};
