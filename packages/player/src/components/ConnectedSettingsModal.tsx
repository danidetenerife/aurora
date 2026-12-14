import {
  BlocksIcon,
  ChevronLeft,
  LaptopIcon,
  ScrollTextIcon,
  Settings2Icon,
  SparklesIcon,
  X,
} from 'lucide-react';
import { FC, lazy, Suspense } from 'react';

import { useTranslation } from '@aurora/i18n';
import { SettingsPanel } from '@aurora/ui';

import { isCapacitorEnvironment } from '../services/universalStore';
import {
  useSettingsModalStore,
  type SettingsTab,
} from '../stores/settingsModalStore';
import { Plugins } from '../views/Plugins/Plugins';
import { Settings } from '../views/Settings/Settings';
import { SocialLinks } from './SocialLinks';
import { VersionString } from './VersionString';

const LazyLogs = lazy(() =>
  import('../views/Logs/Logs').then((mod) => ({ default: mod.Logs })),
);
const LazySyncSettingsView = lazy(() =>
  import('../views/Sync/SyncSettingsView').then((mod) => ({
    default: mod.SyncSettingsView,
  })),
);
const LazyWhatsNew = lazy(() =>
  import('../views/WhatsNew/WhatsNew').then((mod) => ({
    default: mod.WhatsNew,
  })),
);

const SETTINGS_TABS = [
  {
    id: 'general' as SettingsTab,
    icon: <Settings2Icon />,
    label: 'General',
    content: () => <Settings />,
  },
  {
    id: 'sync' as SettingsTab,
    icon: <LaptopIcon />,
    label: 'Sync',
    content: () => (
      <Suspense fallback={null}>
        <LazySyncSettingsView />
      </Suspense>
    ),
  },
  {
    id: 'plugins' as SettingsTab,
    icon: <BlocksIcon />,
    label: 'Plugins',
    content: () => <Plugins />,
  },
  {
    id: 'logs' as SettingsTab,
    icon: <ScrollTextIcon />,
    label: 'Logs',
    content: () => (
      <Suspense fallback={null}>
        <LazyLogs />
      </Suspense>
    ),
  },
  {
    id: 'whats-new' as SettingsTab,
    icon: <SparklesIcon />,
    label: "What's New",
    content: () => (
      <Suspense fallback={null}>
        <LazyWhatsNew />
      </Suspense>
    ),
  },
];

export const ConnectedSettingsModal: FC = () => {
  const { t } = useTranslation('preferences');
  const { isOpen, close, activeTab, setActiveTab } = useSettingsModalStore();

  const visibleTabs = isCapacitorEnvironment()
    ? SETTINGS_TABS.filter(
        (tab) => !['shortcuts', 'logs', 'whats-new'].includes(tab.id),
      )
    : SETTINGS_TABS;
  const tabs = visibleTabs.map((tab) => ({
    ...tab,
    label: t(`${tab.id}.title`, tab.label),
  }));

  if (isCapacitorEnvironment()) {
    if (!isOpen) {
      return null;
    }

    const currentTabId = tabs.some((tab) => tab.id === activeTab)
      ? activeTab
      : 'general';
    const currentTab = tabs.find((tab) => tab.id === currentTabId) ?? tabs[0];

    return (
      <div
        role="dialog"
        aria-modal="true"
        className="bg-background text-foreground fixed inset-0 z-[75] flex flex-col pt-[max(2.25rem,env(safe-area-inset-top,0px))] pb-[max(1.5rem,env(safe-area-inset-bottom,0px))]"
        data-testid="mobile-settings-modal"
      >
        <div className="border-border bg-background-secondary flex shrink-0 items-center justify-between border-b px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={close}
              className="bg-background-input text-foreground flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-95"
              aria-label="Volver"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <h1 className="font-heading text-foreground text-xl font-bold tracking-tight select-none">
              Ajustes
            </h1>
          </div>
          <button
            type="button"
            onClick={close}
            className="text-foreground-secondary hover:bg-background-input hover:text-foreground flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-colors active:scale-95"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="no-scrollbar border-border bg-background-secondary flex shrink-0 items-center gap-2 overflow-x-auto border-b px-4 py-2.5 select-none">
          {tabs.map((tab) => {
            const isActive = tab.id === currentTabId;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`settings-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id as SettingsTab)}
                className={`flex-none cursor-pointer rounded-full px-4 py-1.5 text-sm font-semibold transition-colors active:scale-95 ${
                  isActive
                    ? 'bg-foreground text-background'
                    : 'bg-background-input text-foreground hover:bg-border-input'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 py-4 pb-32">
          {currentTab.content()}
          <div className="border-border text-foreground-secondary mt-8 flex flex-col items-center gap-2 border-t pt-6">
            <SocialLinks />
            <VersionString />
          </div>
          <div
            className="pointer-events-none h-8 shrink-0 select-none"
            aria-hidden="true"
          />
        </div>
      </div>
    );
  }

  return (
    <SettingsPanel
      isOpen={isOpen}
      onClose={close}
      tabs={tabs}
      activeTab={
        tabs.some((tab) => tab.id === activeTab) ? activeTab : 'general'
      }
      onTabChange={(tabId) => setActiveTab(tabId as SettingsTab)}
      navFooter={
        <div className="flex flex-col items-center gap-2">
          <SocialLinks />
          <VersionString />
        </div>
      }
    />
  );
};
