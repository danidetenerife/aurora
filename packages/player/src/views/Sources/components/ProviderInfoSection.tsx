import { LucideIcon } from 'lucide-react';
import { ComponentProps, FC } from 'react';

import { useTranslation } from '@aurora/i18n';
import type { ProviderKind } from '@aurora/plugin-sdk';
import { Badge } from '@aurora/ui';

import { useProviders } from '../../../hooks/useProviders';
import { ProviderPill } from './ProviderPill';

type ProviderInfoSectionProps = {
  kind: ProviderKind;
  Icon: LucideIcon;
  color: ComponentProps<typeof Badge>['color'];
};

export const ProviderInfoSection: FC<ProviderInfoSectionProps> = ({
  kind,
  Icon,
  color,
}) => {
  const { t } = useTranslation('sources');
  const providers = useProviders(kind);

  return (
    <div
      data-testid={`sources-section-${kind}`}
      className="bg-card/85 flex flex-col gap-3 rounded-2xl border border-white/[0.07] p-5"
    >
      <div className="flex items-start gap-3">
        <div className="text-foreground-secondary flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.05]">
          <Icon size={16} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-heading text-foreground text-base font-bold tracking-tight">
            {t(kind)}
          </h3>
          <p className="text-foreground-secondary mt-0.5 text-xs leading-relaxed sm:text-sm">
            {t(`${kind}Description`)}
          </p>
        </div>
      </div>
      {providers.length ? (
        <div className="flex flex-wrap gap-2 pt-1">
          {providers.map((provider) => (
            <ProviderPill
              key={provider.id}
              Icon={Icon}
              color={color}
              data-testid="provider-list-item"
            >
              {provider.name}
            </ProviderPill>
          ))}
        </div>
      ) : (
        <p
          className="text-foreground-secondary text-sm italic"
          data-testid="no-providers-message"
        >
          {t('noProviders')}
        </p>
      )}
    </div>
  );
};
