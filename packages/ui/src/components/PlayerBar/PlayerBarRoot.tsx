import { FC, ReactNode } from 'react';

import { BottomBar } from '..';
import { cn } from '../../utils';

export type PlayerBarRootProps = {
  left?: ReactNode;
  center?: ReactNode;
  right?: ReactNode;
  className?: string;
};
export const PlayerBarRoot: FC<PlayerBarRootProps> = ({
  left,
  center,
  right,
  className = '',
}) => (
  <BottomBar
    className={cn(
      'h-auto min-h-[76px] px-3 py-2 sm:min-h-[82px] sm:px-5 sm:py-2.5',
      className,
    )}
  >
    <div className="flex w-full items-center justify-between gap-2 sm:grid sm:grid-cols-[minmax(200px,1fr)_minmax(300px,1.5fr)_minmax(180px,1fr)] sm:items-center sm:gap-5">
      {left && <div className="min-w-0 flex-1 sm:flex-initial">{left}</div>}
      {center && (
        <div className="w-full min-w-0 justify-self-center">{center}</div>
      )}
      {right && (
        <div className="hidden justify-self-end sm:flex sm:items-center sm:gap-2">
          {right}
        </div>
      )}
    </div>
  </BottomBar>
);
