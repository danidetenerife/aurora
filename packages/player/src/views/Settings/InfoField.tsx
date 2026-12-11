import { FC } from 'react';

import { CopyButton } from '@aurora/ui';

type Props = {
  label: string;
  description?: string;
  value: string | undefined;
};

export const InfoField: FC<Props> = ({ label, description, value }) => (
  <div className="flex flex-col gap-2">
    <span className="text-foreground text-sm font-semibold">{label}</span>
    <div className="flex items-center gap-2">
      <div
        data-testid="info-field-value"
        className="flex-1 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 font-mono text-sm"
      >
        {value}
      </div>
      <CopyButton
        data-testid="info-field-copy-button"
        text={value ?? ''}
        variant="ghost"
      />
    </div>
    {description && (
      <p className="text-foreground-secondary text-xs leading-relaxed select-none sm:text-sm">
        {description}
      </p>
    )}
  </div>
);
