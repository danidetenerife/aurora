import { Tab } from '@headlessui/react';
import { FC, Fragment, PropsWithChildren } from 'react';

import { cn } from '../../utils';
import { Button } from '../Button';
import { useTabsContext } from './context';

type TabsTabProps = PropsWithChildren<{
  disabled?: boolean;
  className?: string;
}>;

export const TabsTab: FC<TabsTabProps> = ({
  children,
  disabled,
  className,
}) => {
  const { tabClassName } = useTabsContext();
  return (
    <Tab as={Fragment} disabled={disabled}>
      {({ selected }) => (
        <Button
          type="button"
          disabled={disabled}
          variant="text"
          size="sm"
          className={cn(
            'shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold whitespace-nowrap transition-all duration-200',
            selected
              ? 'bg-foreground text-background hover:bg-foreground hover:text-background shadow-sm'
              : 'text-foreground-secondary hover:text-foreground hover:bg-white/[0.06]',
            tabClassName,
            className,
          )}
          data-selected={selected ? '' : undefined}
        >
          {children}
        </Button>
      )}
    </Tab>
  );
};
