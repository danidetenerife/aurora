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
      className="pointer-events-none z-50 flex flex-col gap-0.5 rounded-xl border border-white/[0.1] bg-[#131825]/96 px-2.5 py-1.5 whitespace-nowrap shadow-[0_12px_28px_rgba(0,0,0,0.5)] backdrop-blur-xl"
    >
      <span className="font-heading text-sm leading-none font-extrabold">
        {value}
      </span>
      <span className="text-foreground-secondary font-mono text-[10px]">
        {label}
      </span>
    </div>
  ),
);

ChartTooltip.displayName = 'ChartTooltip';
