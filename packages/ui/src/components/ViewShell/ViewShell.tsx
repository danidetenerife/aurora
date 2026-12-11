import { FC, ReactNode } from 'react';

import { cn } from '../../utils';
import { ScrollableArea } from '../ScrollableArea';

type ViewShellClasses = {
  root?: string;
  scrollableArea?: string;
};

type ViewShellProps = {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  'data-testid'?: string;
  classes?: ViewShellClasses;
};

export const ViewShell: FC<ViewShellProps> = ({
  children,
  title,
  subtitle,
  'data-testid': dataTestId,
  classes,
}) => (
  <div
    className={cn(
      'relative flex h-full min-h-0 w-full flex-1 flex-col items-start justify-start bg-transparent px-5 pt-5 sm:px-7 sm:pt-6',
      classes?.root,
    )}
    data-testid={dataTestId}
  >
    {title && (
      <h1
        className="aurora-hero-heading font-heading mb-5 flex w-full flex-0 flex-row text-left text-3xl font-semibold tracking-tight sm:text-4xl"
        data-testid="title"
      >
        {title}
      </h1>
    )}
    {subtitle && (
      <h2 className="text-foreground-secondary mb-4 flex w-full flex-0 flex-row text-left text-sm font-medium">
        {subtitle}
      </h2>
    )}
    <ScrollableArea
      className={cn(
        'flex min-h-0 w-full flex-1 flex-col',
        classes?.scrollableArea,
      )}
    >
      {children}
    </ScrollableArea>
  </div>
);
