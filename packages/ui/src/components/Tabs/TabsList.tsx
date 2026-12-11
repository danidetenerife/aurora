import { TabList } from '@headlessui/react';
import { FC, PropsWithChildren } from 'react';

import { cn } from '../../utils';
import { useTabsContext } from './context';

type TabsListProps = PropsWithChildren<{
  className?: string;
}>;

export const TabsList: FC<TabsListProps> = ({ children, className }) => {
  const {
    ids: { listId },
    listClassName,
  } = useTabsContext();
  return (
    <TabList
      id={listId}
      className={cn(
        'scrollbar-hide inline-flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-full border border-white/[0.08] bg-white/[0.04] p-1',
        listClassName,
        className,
      )}
    >
      {children}
    </TabList>
  );
};
