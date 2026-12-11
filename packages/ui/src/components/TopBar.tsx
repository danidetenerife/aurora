import { FC, ReactNode } from 'react';

import { cn } from '../utils';

type TopBarProps = {
  children?: ReactNode;
  className?: string;
  draggable?: boolean;
};

export const TopBar: FC<TopBarProps> = ({ children, className = '' }) => {
  return (
    <header
      className={cn(
        'bg-background grid h-14 grid-cols-[1fr_4fr_1fr] items-center gap-3 px-4 select-none',
        className,
      )}
      data-tauri-drag-region
    >
      {children}
    </header>
  );
};
