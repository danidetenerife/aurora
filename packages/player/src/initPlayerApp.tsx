import React from 'react';

import App, { defaultQueryClient } from './App';
import { initLogStream } from './hooks/useLogStream';
import { registerBuiltInCoreSettings } from './services/coreSettings';
import { initDiscoveryService } from './services/discoveryService';
import { initHistoryService } from './services/history';
import {
  applyLanguageFromSettings,
  changeLanguage,
  initLanguageWatcher,
} from './services/languageService';
import { initMediaSessionService } from './services/mediaSessionService';
import { p2pSyncService } from './services/p2pSyncService';
import { personalizationEngine } from './services/personalizationEngine';
import { initPlaybackEventBridge } from './services/playbackEventBridge';
import { hydratePluginsFromRegistry } from './services/plugins/pluginBootstrap';
import { providersHost } from './services/providersHost';
import { initSpatialNavigation } from './services/spatialNavigation';
import { ytdlpEnsureInstalled } from './services/tauri/commands';
import { isGoogleTVEnvironment } from './services/tvDetection';
import { isTauriEnvironment } from './services/universalStore';
import { initCarModeService } from './stores/carModeStore';
import { initializeFavoritesStore } from './stores/favoritesStore';
import { initializePlaylistStore } from './stores/playlistStore';
import { initializeProvidersStore } from './stores/providersStore';
import { initializeQueueStore } from './stores/queueStore';
import { initializeSettingsStore } from './stores/settingsStore';
import { initializeShortcutsStore } from './stores/shortcutsStore';
import { hydrateThemeStore } from './stores/themeStore';
import { useUpdaterStore } from './stores/updaterStore';

export const initPlayerApp = async (
  root: ReturnType<typeof import('react-dom/client').createRoot>,
) => {
  if (process.env.NODE_ENV !== 'test') {
    await changeLanguage('es_ES');
  }

  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );

  if (typeof window !== 'undefined' && !isTauriEnvironment()) {
    try {
      Object.defineProperty(document, 'hidden', {
        get: () => false,
        configurable: true,
      });
      Object.defineProperty(document, 'visibilityState', {
        get: () => 'visible',
        configurable: true,
      });
      Object.defineProperty(Document.prototype, 'hidden', {
        get: () => false,
        configurable: true,
      });
      Object.defineProperty(Document.prototype, 'visibilityState', {
        get: () => 'visible',
        configurable: true,
      });
    } catch {}
  }

  if (isGoogleTVEnvironment()) {
    try {
      initSpatialNavigation();
      document.documentElement.setAttribute('data-platform', 'tv');
    } catch {}
  }

  try {
    if (isTauriEnvironment()) {
      initLogStream();
    }

    await Promise.all([
      initializeSettingsStore(),
      initializeShortcutsStore(),
      initializeQueueStore(),
      initializeFavoritesStore(),
      initializePlaylistStore(),
      initializeProvidersStore(),
    ]);
    personalizationEngine.start();
    await registerBuiltInCoreSettings();
    personalizationEngine.notify('local');
    await initDiscoveryService();

    try {
      initHistoryService();
    } catch {}

    try {
      initMediaSessionService();
    } catch {}

    try {
      void initCarModeService();
    } catch {}

    if (isTauriEnvironment()) {
      try {
        await initPlaybackEventBridge();
      } catch {}
    }

    try {
      await applyLanguageFromSettings();
      initLanguageWatcher();
    } catch {}

    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', 'dark');
      document.documentElement.setAttribute('data-theme-id', 'aurora:default');
    }

    try {
      await hydrateThemeStore();
    } catch {}

    try {
      await hydratePluginsFromRegistry();
      providersHost.resolveActiveOnBootstrap();
      personalizationEngine.notify('local');
      defaultQueryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } catch {}

    try {
      p2pSyncService.startBackgroundSyncWatcher();
      void p2pSyncService.syncNow().then(() => {
        personalizationEngine.notify('remote');
        defaultQueryClient.invalidateQueries({ queryKey: ['dashboard'] });
        defaultQueryClient.invalidateQueries({ queryKey: ['history'] });
        defaultQueryClient.invalidateQueries({ queryKey: ['favorites'] });
        defaultQueryClient.invalidateQueries({ queryKey: ['playlists'] });
      });
    } catch {}

    try {
      if (!isGoogleTVEnvironment()) {
        void useUpdaterStore.getState().checkForUpdate();
      }
    } catch {}

    if (isTauriEnvironment()) {
      try {
        void ytdlpEnsureInstalled();
      } catch {}
      try {
        const { getCurrentWindow } = await import('@tauri-apps/api/window');
        await getCurrentWindow().show();
      } catch {}
    }
  } catch (error) {
    console.error('Initialization error:', error);
  }
};
