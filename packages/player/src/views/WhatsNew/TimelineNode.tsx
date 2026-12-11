import { SparklesIcon } from 'lucide-react';
import { FC } from 'react';

type TimelineNodeProps = {
  isLatest?: boolean;
};

export const TimelineNode: FC<TimelineNodeProps> = ({ isLatest }) =>
  isLatest ? (
    <div className="bg-primary text-primary-foreground flex size-7 shrink-0 items-center justify-center rounded-full shadow-[0_0_16px_rgba(20,216,163,0.45)]">
      <SparklesIcon className="size-3.5" strokeWidth={2.5} />
    </div>
  ) : (
    <div className="flex size-3.5 shrink-0 items-center justify-center rounded-full border border-white/25 bg-[#151924]">
      <div className="size-1.5 rounded-full bg-white/70" />
    </div>
  );
