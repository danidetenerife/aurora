import { CSSProperties, forwardRef } from 'react';

type ChartTooltipProps = {
  value: string;
  label: string;
  style?: CSSProperties;
  testId?: string;
};

export const ChartTooltip = forwardRef<HTMLDivElement, ChartTooltipProps>(
  ({ value, label, style, testId }, ref) => (
    <div
      ref={ref}
      role="tooltip"
      data-testid={testId}
      style={style}
      className="bg-background-tertiary border-border pointer-events-none z-50 flex flex-col gap-0.5 rounded-lg border px-2.5 py-1.5 whitespace-nowrap shadow-md"
    >
      <span className="font-heading text-sm leading-none font-bold">
        {value}
      </span>
      <span className="text-foreground-secondary font-mono text-xs">
        {label}
      </span>
    </div>
  ),
);

ChartTooltip.displayName = 'ChartTooltip';
