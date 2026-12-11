import { Switch as HeadlessSwitch } from '@headlessui/react';
import { ComponentPropsWithoutRef, forwardRef, ReactNode } from 'react';

import { cn } from '../../utils';

type ToggleProps = Omit<
  ComponentPropsWithoutRef<'button'>,
  'onChange' | 'value' | 'role' | 'aria-checked'
> & {
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  label?: string;
  thumbIcon?: ReactNode;
  checkedThumbIcon?: ReactNode;
  name?: string;
  value?: string;
  form?: string;
};

export const Toggle = forwardRef<HTMLButtonElement, ToggleProps>(
  (
    {
      checked,
      defaultChecked = false,
      onChange,
      className,
      disabled,
      label,
      thumbIcon,
      checkedThumbIcon,
      name,
      value,
      form,
      ...rest
    },
    ref,
  ) => (
    <HeadlessSwitch
      as="button"
      type="button"
      ref={ref}
      checked={checked}
      defaultChecked={checked === undefined ? defaultChecked : undefined}
      onChange={(val: boolean) => onChange?.(val)}
      aria-label={label}
      disabled={disabled}
      name={name}
      value={value}
      form={form}
      className={cn(
        'focus-visible:ring-primary/50 relative inline-flex h-6 w-11 cursor-pointer items-center rounded-full border border-white/[0.12] bg-white/[0.14] transition-all focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none',
        'data-checked:border-primary/70 data-checked:bg-primary',
        'data-disabled:cursor-not-allowed data-disabled:opacity-50',
        'group',
        className,
      )}
      {...rest}
    >
      {({ checked }) => (
        <span
          className={cn(
            'pointer-events-none flex h-4 w-4 items-center justify-center rounded-full bg-white shadow-sm ring-0 transition-transform [&>svg]:fill-white dark:[&>svg]:fill-black',
            // Positioning via data-attribute with group
            'translate-x-1 group-data-checked:translate-x-5.5',
          )}
        >
          {checked && checkedThumbIcon ? checkedThumbIcon : thumbIcon}
        </span>
      )}
    </HeadlessSwitch>
  ),
);
