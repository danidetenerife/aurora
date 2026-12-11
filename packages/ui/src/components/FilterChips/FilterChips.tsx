import { cva } from 'class-variance-authority';
import { ComponentProps, FC } from 'react';

import { cn } from '../../utils';
import { useFilterChips, UseFilterChipsConfig } from './useFilterChips';

const chipVariants = cva(
  'inline-flex cursor-pointer items-center justify-center rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 active:scale-[0.97]',
  {
    variants: {
      selected: {
        true: 'border-foreground bg-foreground text-background shadow-sm',
        false:
          'text-foreground-secondary hover:text-foreground border-white/[0.09] bg-white/[0.04] hover:bg-white/[0.08]',
      },
    },
    defaultVariants: {
      selected: false,
    },
  },
);

export type FilterChip = {
  id: string;
  label: string;
};

type BaseProps = Omit<ComponentProps<'div'>, 'onChange'> & {
  items: FilterChip[];
};

type SingleSelectProps = BaseProps & {
  multiple?: false;
  selected: string;
  onChange: (id: string) => void;
};

type MultiSelectProps = BaseProps & {
  multiple: true;
  selected: string[];
  onChange: (ids: string[]) => void;
};

export type FilterChipsProps = SingleSelectProps | MultiSelectProps;

export const FilterChips: FC<FilterChipsProps> = (props) => {
  const { items, className, multiple, selected, onChange, ...rest } = props;

  const hookConfig: UseFilterChipsConfig = multiple
    ? { multiple: true, selected, onChange }
    : {
        selected: selected as string,
        onChange: onChange as (id: string) => void,
      };

  const { isSelected, handleClick } = useFilterChips(hookConfig);

  return (
    <div
      data-testid="filter-chips"
      className={cn('flex flex-wrap gap-2', className)}
      role={multiple ? 'group' : 'radiogroup'}
      aria-label="Filter options"
      {...rest}
    >
      {items.map((item) => {
        const checked = isSelected(item.id);
        return (
          <button
            key={item.id}
            type="button"
            role={multiple ? 'checkbox' : 'radio'}
            aria-checked={checked}
            className={chipVariants({ selected: checked })}
            onClick={() => handleClick(item.id)}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
};
