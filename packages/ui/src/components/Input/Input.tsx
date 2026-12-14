import { Input as HeadlessInput } from '@headlessui/react';
import { cva, type VariantProps } from 'class-variance-authority';
import {
  ComponentPropsWithoutRef,
  forwardRef,
  useId,
  type ReactNode,
} from 'react';

import { cn } from '../../utils';

const inputVariants = cva(
  'text-foreground placeholder:text-foreground-secondary focus-visible:border-foreground w-full px-3.5 transition-colors focus-visible:outline-none',
  {
    variants: {
      variant: {
        text: '',
        search: '',
        number: '',
        password: '',
        borderless:
          'border-b-border !rounded-none rounded-none !border-r-0 !border-l-0 border-t-transparent px-4 outline-none focus-visible:ring-0 focus-visible:ring-offset-0',
      },
      tone: {
        primary: 'bg-background-input',
        secondary: 'bg-background-input',
      },
      size: {
        sm: 'h-9 text-sm',
        default: 'h-10 text-sm',
        lg: 'h-11 text-base',
      },
      state: {
        normal: '',
        error: 'border-accent-red',
      },
      withAddon: {
        false: 'border-border rounded-xl border',
        true: 'rounded-l-xl border-0 focus-visible:ring-0 focus-visible:ring-offset-0',
      },
    },
    defaultVariants: {
      variant: 'text',
      tone: 'primary',
      size: 'default',
      state: 'normal',
      withAddon: false,
    },
  },
);

type InputProps = Omit<ComponentPropsWithoutRef<'input'>, 'size'> &
  VariantProps<typeof inputVariants> & {
    label?: string;
    description?: string;
    error?: string;
    endAddon?: ReactNode;
  };

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    id,
    label,
    description,
    error,
    variant = 'text',
    tone = 'primary',
    size,
    className,
    endAddon,
    type,
    ...rest
  },
  ref,
) {
  const reactId = useId();
  const inputId = id ?? `input-${reactId}`;
  const labelId = `${inputId}-label`;
  const descriptionId = `${inputId}-description`;
  const errorId = `${inputId}-error`;

  const describedBy = [
    description ? descriptionId : null,
    error ? errorId : null,
  ]
    .filter(Boolean)
    .join(' ');

  const state = error ? 'error' : 'normal';
  const inputType =
    type ?? ((variant ?? 'text') as 'text' | 'number' | 'password' | 'search');

  return (
    <div className="flex w-full flex-col gap-2">
      {label && (
        <label
          htmlFor={inputId}
          id={labelId}
          className="text-foreground text-sm font-semibold"
        >
          {label}
        </label>
      )}
      {endAddon ? (
        <div className="border-border bg-background-input focus-within:border-foreground inline-flex w-full items-stretch overflow-hidden rounded-xl border transition-colors">
          <HeadlessInput
            as="input"
            id={inputId}
            ref={ref}
            type={inputType}
            aria-labelledby={label ? labelId : undefined}
            aria-describedby={describedBy || undefined}
            aria-invalid={!!error || undefined}
            aria-errormessage={error ? errorId : undefined}
            inputMode={variant === 'number' ? 'numeric' : undefined}
            invalid={!!error}
            className={cn(
              inputVariants({
                variant,
                size,
                tone,
                state,
                withAddon: true,
                className,
              }),
            )}
            {...rest}
          />
          <div className="text-foreground-secondary border-border flex items-center gap-2 border-l px-3 text-sm">
            {endAddon}
          </div>
        </div>
      ) : (
        <HeadlessInput
          as="input"
          id={inputId}
          ref={ref}
          type={inputType}
          aria-labelledby={label ? labelId : undefined}
          aria-describedby={describedBy || undefined}
          aria-invalid={!!error || undefined}
          aria-errormessage={error ? errorId : undefined}
          inputMode={variant === 'number' ? 'numeric' : undefined}
          invalid={!!error}
          className={cn(
            inputVariants({ variant, size, tone, state, className }),
          )}
          {...rest}
        />
      )}
      {description && (
        <p
          id={descriptionId}
          className="text-foreground-secondary text-sm select-none"
        >
          {description}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-accent-red text-xs select-none">
          {error}
        </p>
      )}
    </div>
  );
});
