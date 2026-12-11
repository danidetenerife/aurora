import { LucideIcon } from 'lucide-react';
import { FC, ReactNode } from 'react';

import { useTranslation } from '@aurora/i18n';
import type { ProviderKind } from '@aurora/plugin-sdk';
import { Select } from '@aurora/ui';

import { useProviders } from '../../../hooks/useProviders';

type ProviderKindSectionProps = {
  kind: ProviderKind;
  Icon: LucideIcon;
  value?: string;
  disabled?: boolean;
  lockedReason?: ReactNode;
  onValueChange?: (providerId: string) => void;
  warnings?: { providerName: string; message: string }[];
};

export const ProviderKindSection: FC<ProviderKindSectionProps> = ({
  kind,
  Icon,
  value,
  disabled,
  lockedReason,
  onValueChange,
  warnings,
}) => {
  const { t } = useTranslation('sources');
  const providers = useProviders(kind);
  const options = providers.map((provider) => ({
    id: provider.id,
    label: provider.name,
  }));

  return (
    <div
      data-testid={`sources-section-${kind}`}
      className="bg-card/85 flex flex-col gap-3 rounded-2xl border border-white/[0.07] p-5 transition-colors hover:border-white/[0.12]"
    >
      <div className="flex items-start gap-3">
        <div className="bg-primary/12 text-primary flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.06]">
          <Icon size={17} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-heading text-foreground text-base font-bold tracking-tight">
            {t(kind)}
          </h3>
          <p className="text-foreground-secondary mt-0.5 text-sm leading-relaxed">
            {t(`${kind}Description`)}
          </p>
        </div>
      </div>
      {providers.length ? (
        <Select
          options={options}
          value={value}
          disabled={disabled}
          onValueChange={onValueChange}
        />
      ) : (
        <p
          className="text-foreground-secondary rounded-xl border border-dashed border-white/[0.08] bg-white/[0.02] px-3.5 py-2.5 text-sm italic"
          data-testid="no-providers-message"
        >
          {t('noProviders')}
        </p>
      )}
      {lockedReason && (
        <p
          className="text-foreground-secondary rounded-xl border border-white/[0.06] bg-white/[0.03] px-3.5 py-2.5 text-sm leading-relaxed"
          data-testid="locked-reason"
        >
          {lockedReason}
        </p>
      )}
      {warnings?.map((warning) => (
        <p
          key={warning.providerName}
          className="border-accent-orange/25 bg-accent-orange/[0.08] text-foreground-secondary rounded-xl border px-3.5 py-2 text-sm"
          data-testid={`provider-warning-${warning.providerName}`}
        >
          {warning.message}
        </p>
      ))}
    </div>
  );
};
