import { cva, type VariantProps } from 'class-variance-authority';
import { ComponentProps, forwardRef } from 'react';

import { cn } from '../../utils';

const textareaVariants = cva(
  'text-foreground placeholder:text-foreground-secondary focus-visible:border-primary/60 focus-visible:ring-primary/35 w-full resize-y rounded-xl border border-white/[0.09] px-3.5 py-2.5 text-sm transition-colors focus-visible:ring-2 focus-visible:outline-none',
  {
    variants: {
      tone: {
        primary: 'bg-card/90',
        secondary: 'bg-white/[0.04]',
      },
    },
    defaultVariants: {
      tone: 'primary',
    },
  },
);

type TextareaProps = ComponentProps<'textarea'> &
  VariantProps<typeof textareaVariants>;

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea({ tone, className, ...props }, ref) {
    return (
      <textarea
        ref={ref}
        className={cn(textareaVariants({ tone, className }))}
        {...props}
      />
    );
  },
);
