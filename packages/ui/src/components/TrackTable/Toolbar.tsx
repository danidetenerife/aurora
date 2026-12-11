import { FilterIcon, PlayIcon, PlusIcon } from 'lucide-react';

import { cn } from '../../utils';
import { Button } from '../Button';
import { Input } from '../Input';
import { Tooltip } from '../Tooltip';
import { useTrackTableContext } from './TrackTableContext';

type ToolbarProps = {
  filterValue: string;
  onFilterChange: (value: string) => void;
  className?: string;
};

export function Toolbar({
  filterValue,
  onFilterChange,
  className,
}: ToolbarProps) {
  const { features, actions, labels } = useTrackTableContext();

  if (!features.playAll && !features.addAllToQueue && !features.filterable) {
    return null;
  }

  return (
    <div className={cn('mb-1 flex items-center gap-2.5', className)}>
      {features.playAll && (
        <Tooltip content={labels.playAll} side="bottom">
          <Button
            size="icon"
            className="rounded-full"
            onClick={actions.onPlayAll}
            data-testid="play-all-button"
          >
            <PlayIcon size={16} className="ml-0.5 fill-current" />
          </Button>
        </Tooltip>
      )}
      {features.addAllToQueue && (
        <Tooltip content={labels.addAllToQueue} side="bottom">
          <Button
            variant="secondary"
            size="icon"
            className="rounded-full"
            onClick={actions.onAddAllToQueue}
            data-testid="add-all-to-queue-button"
          >
            <PlusIcon size={16} />
          </Button>
        </Tooltip>
      )}
      {features.filterable && (
        <div className="ml-auto inline-flex w-full max-w-sm items-stretch">
          <Input
            size="sm"
            value={filterValue}
            onChange={(event) => onFilterChange(event.target.value)}
            placeholder={labels.filterPlaceholder}
            endAddon={<FilterIcon className="h-4 w-4" aria-hidden="true" />}
          />
        </div>
      )}
    </div>
  );
}
