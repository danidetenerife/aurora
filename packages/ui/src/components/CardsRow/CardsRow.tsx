import isEmpty from 'lodash-es/isEmpty';
import { ChevronLeft, ChevronRight, Filter } from 'lucide-react';
import { FC, ReactNode } from 'react';

import { cn } from '../../utils';
import { Badge } from '../Badge';
import { Button } from '../Button';
import { Card } from '../Card';
import { Input } from '../Input';
import { useCardsRow } from './useCardsRow';

export type CardsRowItem = {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl?: string;
  onClick?: () => void;
  action?: ReactNode;
};

export type CardsRowLabels = {
  filterPlaceholder: string;
  nothingFound: string;
};

export type CardsRowProps = {
  title: string;
  badge?: string;
  items: CardsRowItem[];
  labels: CardsRowLabels;
  className?: string;
  'data-testid'?: string;
};

export const CardsRow: FC<CardsRowProps> = ({
  title,
  badge,
  items,
  labels,
  className,
  'data-testid': testId = 'cards-row',
}) => {
  const {
    filterText,
    setFilterText,
    clearFilter,
    filteredItems,
    scrollContainerRef,
    scrollLeft,
    scrollRight,
  } = useCardsRow(items);

  return (
    <div data-testid={testId} className={cn('flex flex-col gap-4', className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 className="font-heading text-foreground text-xl font-semibold tracking-tight sm:text-2xl">
            {title}
          </h2>
          {badge && (
            <Badge
              data-testid="cards-row-badge"
              variant="pill"
              className="text-foreground-secondary border-white/[0.08] bg-white/[0.05] shadow-none"
            >
              {badge}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          <div className="w-56 sm:w-64">
            <Input
              data-testid="cards-row-filter"
              size="sm"
              tone="secondary"
              placeholder={labels.filterPlaceholder}
              value={filterText}
              onChange={(event) => setFilterText(event.target.value)}
              className="rounded-full"
              endAddon={
                <button
                  data-testid="cards-row-clear-filter"
                  type="button"
                  className="text-foreground-secondary hover:text-foreground cursor-pointer"
                  onClick={clearFilter}
                >
                  <Filter size={14} />
                </button>
              }
            />
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              data-testid="cards-row-scroll-left"
              size="icon"
              onClick={scrollLeft}
              variant="noShadow"
              className="size-8 rounded-full"
            >
              <ChevronLeft size={16} />
            </Button>
            <Button
              data-testid="cards-row-scroll-right"
              size="icon"
              onClick={scrollRight}
              variant="noShadow"
              className="size-8 rounded-full"
            >
              <ChevronRight size={16} />
            </Button>
          </div>
        </div>
      </div>

      <div
        ref={scrollContainerRef}
        className="scrollbar-hide flex gap-4 overflow-x-auto overflow-y-visible [scroll-behavior:smooth] pt-1 pb-3"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {isEmpty(filteredItems) ? (
          <div
            data-testid="cards-row-nothing-found"
            className="text-foreground-secondary py-8 text-sm"
          >
            {labels.nothingFound}
          </div>
        ) : (
          filteredItems.map((item) => (
            <Card
              key={item.id}
              className="flex-shrink-0"
              src={item.imageUrl}
              title={item.title}
              subtitle={item.subtitle}
              action={item.action}
              onClick={item.onClick}
            />
          ))
        )}
      </div>
    </div>
  );
};
