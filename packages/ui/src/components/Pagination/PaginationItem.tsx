import { cva } from 'class-variance-authority';
import { FC } from 'react';

import { cn } from '../../utils';
import { PageItem } from './paginationRange';

const pageVariants = cva(
  'inline-flex size-8 cursor-pointer items-center justify-center rounded-xl border text-sm font-semibold transition-all',
  {
    variants: {
      selected: {
        true: 'bg-primary text-primary-foreground border-primary/40 shadow-[0_4px_12px_rgba(20,216,163,0.28)]',
        false:
          'text-foreground-secondary hover:text-foreground border-transparent bg-transparent hover:bg-white/[0.08]',
      },
    },
    defaultVariants: {
      selected: false,
    },
  },
);

type PaginationItemProps = {
  item: PageItem;
  currentPage: number;
  onPageChange: (page: number) => void;
  pageLabel: (pageNumber: number) => string;
};

export const PaginationItem: FC<PaginationItemProps> = ({
  item,
  currentPage,
  onPageChange,
  pageLabel,
}) => {
  if (item.kind === 'ellipsis') {
    return (
      <span
        aria-hidden="true"
        data-testid="pagination-item"
        className="text-foreground-secondary inline-flex size-8 items-center justify-center select-none"
      >
        …
      </span>
    );
  }

  const isCurrent = item.page === currentPage;
  return (
    <button
      type="button"
      data-testid="pagination-item"
      aria-label={pageLabel(item.page)}
      aria-current={isCurrent ? 'page' : undefined}
      className={cn(pageVariants({ selected: isCurrent }))}
      onClick={() => onPageChange(item.page)}
    >
      {item.page}
    </button>
  );
};
