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
  'text-foreground placeholder:text-foreground-secondary focus-visible:border-primary/60 focus-visible:ring-primary/25 w-full px-3.5 transition-colors focus-visible:ring-2 focus-visible:outline-none',
  {
    variants: {
      variant: {
        text: '',
        search: '',
        number: '',
        password: '',
        borderless:
          '!rounded-none rounded-none !border-r-0 !border-l-0 border-t-transparent border-b-white/[0.12] px-4 outline-none focus-visible:ring-0 focus-visible:ring-offset-0',
      },
      tone: {
        primary: 'bg-background-input',
        secondary: 'bg-[#131722]',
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
        false: 'rounded-xl border border-white/[0.09]',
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
        <div className="focus-within:border-primary/60 focus-within:ring-primary/20 inline-flex w-full items-stretch overflow-hidden rounded-xl border border-white/[0.09] bg-[#131722] transition-colors focus-within:ring-2">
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
          <div className="text-foreground-secondary flex items-center gap-2 border-l border-white/[0.07] bg-white/[0.04] px-3 text-sm">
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
