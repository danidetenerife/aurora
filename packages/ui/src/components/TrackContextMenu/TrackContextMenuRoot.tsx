import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { createContext, FC, ReactNode, useContext, useState } from 'react';

type TrackContextMenuRootContextValue = {
  setOpen: (open: boolean) => void;
};

const TrackContextMenuRootContext =
  createContext<TrackContextMenuRootContextValue | null>(null);

export const useTrackContextMenuRoot = () =>
  useContext(TrackContextMenuRootContext);

type TrackContextMenuRootProps = {
  children: ReactNode;
};

export const TrackContextMenuRoot: FC<TrackContextMenuRootProps> = ({
  children,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <TrackContextMenuRootContext.Provider value={{ setOpen }}>
      <DropdownMenu.Root open={open} onOpenChange={setOpen}>
        {children}
      </DropdownMenu.Root>
    </TrackContextMenuRootContext.Provider>
  );
};
