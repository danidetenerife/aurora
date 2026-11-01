import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { flexRender, Row } from '@tanstack/react-table';

import { Track } from '@aurora/model';

import { cn } from '../../utils';
import { useTrackTableContext } from './TrackTableContext';

type SortableRowProps<T extends Track = Track> = {
  row: Row<T>;
  itemId: string;
  isReorderable?: boolean;
  style?: React.CSSProperties;
};

export function SortableRow<T extends Track = Track>({
  row,
  itemId,
  isReorderable = false,
  style: externalStyle,
}: SortableRowProps<T>) {
  const { actions, meta } = useTrackTableContext<T>();
  const isCurrent = Boolean(meta?.isCurrentTrack?.(row.original));
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: itemId,
    disabled: !isReorderable,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    ...externalStyle,
  };

  return (
    <tr
      data-testid="track-row"
      data-active-track={isCurrent ? 'true' : undefined}
      ref={setNodeRef}
      style={style}
      onClick={(event) => {
        if (!event.currentTarget.contains(event.target as Node)) {
          return;
        }
        actions.onPlayNow?.(row.original);
      }}
      onContextMenu={(event) => {
        const triggerButton = event.currentTarget.querySelector<HTMLElement>(
          '[data-testid="track-context-menu-button"]',
        );
        if (triggerButton) {
          event.preventDefault();
          event.stopPropagation();
          triggerButton.dispatchEvent(
            new MouseEvent('contextmenu', {
              bubbles: true,
              cancelable: true,
              clientX: event.clientX,
              clientY: event.clientY,
            }),
          );
        }
      }}
      className={cn(
        'border-border bg-background-secondary group active:bg-background-tertiary cursor-pointer border-b-(length:--border-width) select-none',
        {
          '': !isDragging,
          'z-50': isDragging,
          'cursor-grab': isReorderable,
          'border-l-accent-green bg-accent-green/10 border-l-4 font-bold':
            isCurrent,
        },
      )}
      {...attributes}
      {...listeners}
    >
      {row.getVisibleCells().map((cell) => (
        <Cell key={cell.id} cell={cell} />
      ))}
    </tr>
  );
}

type CellProps<T extends Track> = {
  cell: ReturnType<Row<T>['getVisibleCells']>[number];
};

const Cell = <T extends Track>({ cell }: CellProps<T>) => {
  return flexRender(cell.column.columnDef.cell, cell.getContext());
};
