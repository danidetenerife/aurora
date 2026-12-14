import { SparklesIcon } from 'lucide-react';
import { FC } from 'react';

type TimelineNodeProps = {
  isLatest?: boolean;
};

export const TimelineNode: FC<TimelineNodeProps> = ({ isLatest }) =>
  isLatest ? (
    <div className="bg-primary text-primary-foreground flex size-7 shrink-0 items-center justify-center rounded-full">
      <SparklesIcon className="size-3.5" strokeWidth={2.5} />
    </div>
  ) : (
    <div className="border-border-input bg-background-tertiary flex size-3.5 shrink-0 items-center justify-center rounded-full border">
      <div className="bg-foreground-secondary size-1.5 rounded-full" />
    </div>
  );
