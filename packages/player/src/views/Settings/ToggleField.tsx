import { FC } from 'react';

import { Toggle } from '@aurora/ui';

type Props = {
  label: string;
  description?: string;
  value: boolean | undefined;
  setValue: (v: boolean) => void;
};

export const ToggleField: FC<Props> = ({
  label,
  description,
  value,
  setValue,
}) => (
  <div className="flex items-start justify-between gap-4">
    <div className="min-w-0 flex-1 space-y-1">
      <span className="text-foreground block text-sm font-semibold">
        {label}
      </span>
      {description && (
        <p className="text-foreground-secondary text-xs leading-relaxed select-none sm:text-sm">
          {description}
        </p>
      )}
    </div>
    <div className="shrink-0 pt-0.5">
      <Toggle aria-label={label} checked={Boolean(value)} onChange={setValue} />
    </div>
  </div>
);
