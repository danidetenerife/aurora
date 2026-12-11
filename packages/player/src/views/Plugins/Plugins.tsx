import { FC } from 'react';

import { useTranslation } from '@aurora/i18n';
import { Tabs, ViewShell } from '@aurora/ui';

import { InstalledPlugins } from './InstalledPlugins';
import { PluginStore } from './PluginStore';
import { usePluginsTabs } from './usePluginsTabs';

export const Plugins: FC = () => {
  const { t } = useTranslation('plugins');
  const { selectedTab, setSelectedTab, goToStore } = usePluginsTabs();

  return (
    <ViewShell title={t('title')}>
      <Tabs
        selectedIndex={selectedTab}
        onChange={setSelectedTab}
        className="flex flex-1 flex-col overflow-hidden"
        listClassName="mx-4 md:mx-6"
        panelsClassName="flex-1 overflow-hidden px-4 pt-3 md:px-6"
        panelClassName="flex flex-1 overflow-hidden"
        items={[
          {
            id: 'installed',
            label: t('tabs.installed'),
            content: <InstalledPlugins onGoToStore={goToStore} />,
          },
          {
            id: 'store',
            label: t('tabs.store'),
            content: <PluginStore />,
          },
        ]}
      />
    </ViewShell>
  );
};
