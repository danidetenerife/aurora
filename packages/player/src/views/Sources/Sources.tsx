import {
  BoomBoxIcon,
  GaugeIcon,
  HeadphonesIcon,
  ListMusicIcon,
  SearchIcon,
} from 'lucide-react';
import { FC } from 'react';

import { useTranslation } from '@aurora/i18n';
import type { MetadataProvider } from '@aurora/plugin-sdk';
import { ScrollableArea, ViewShell } from '@aurora/ui';

import { useProviders } from '../../hooks/useProviders';
import { providersHost } from '../../services/providersHost';
import { useProvidersStore } from '../../stores/providersStore';
import { LockedReasonMessage } from './components/LockedReasonMessage';
import { ProviderInfoSection } from './components/ProviderInfoSection';
import { ProviderKindSection } from './components/ProviderKindSection';
import { useProviderWarnings } from './hooks/useProviderWarnings';
import { useStreamingPairing } from './hooks/useStreamingPairing';

export const Sources: FC = () => {
  const { t } = useTranslation('sources');
  const metadataProviders = useProviders('metadata') as MetadataProvider[];
  const streamingProviders = useProviders('streaming');
  const activeMetadataId = useProvidersStore((state) => state.active.metadata);
  const activeStreamingId = useProvidersStore(
    (state) => state.active.streaming,
  );
  const activeDiscoveryId = useProvidersStore(
    (state) => state.active.discovery,
  );

  const activeMetadata = metadataProviders.find(
    (provider) => provider.id === activeMetadataId,
  );

  const { lockedStreamingId, metadataName, streamingName } =
    useStreamingPairing(activeMetadata, streamingProviders);

  const warnings = useProviderWarnings(metadataProviders, streamingProviders);

  return (
    <ViewShell data-testid="sources-view" title={t('title')}>
      <div className="flex h-full w-full items-start justify-center">
        <ScrollableArea
          className="w-full max-w-3xl flex-1 overflow-hidden"
          viewportClassName="flex flex-col gap-4 px-4 pb-10 md:px-6"
        >
          <ProviderKindSection
            kind="metadata"
            Icon={SearchIcon}
            value={activeMetadataId}
            onValueChange={(providerId) =>
              providersHost.setActive('metadata', providerId)
            }
            warnings={warnings}
          />
          <ProviderKindSection
            kind="streaming"
            Icon={HeadphonesIcon}
            value={lockedStreamingId ?? activeStreamingId}
            disabled={!!lockedStreamingId}
            lockedReason={
              metadataName && streamingName ? (
                <LockedReasonMessage
                  metadataName={metadataName}
                  streamingName={streamingName}
                />
              ) : undefined
            }
            onValueChange={(providerId) =>
              providersHost.setActive('streaming', providerId)
            }
          />
          <ProviderKindSection
            kind="discovery"
            Icon={BoomBoxIcon}
            value={activeDiscoveryId}
            onValueChange={(providerId) =>
              providersHost.setActive('discovery', providerId)
            }
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ProviderInfoSection
              kind="dashboard"
              Icon={GaugeIcon}
              color="purple"
            />
            <ProviderInfoSection
              kind="playlists"
              Icon={ListMusicIcon}
              color="green"
            />
          </div>
        </ScrollableArea>
      </div>
    </ViewShell>
  );
};
