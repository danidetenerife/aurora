import { invoke } from '@tauri-apps/api/core';
import {
  Camera,
  Cloud,
  Download,
  Github,
  HardDrive,
  QrCode,
  RefreshCw,
  Search,
  Upload,
  Wifi,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { FC, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { Badge, Button, Input, Toggle } from '@aurora/ui';

import { p2pSyncService } from '../../services/p2pSyncService';
import type { SyncProviderType } from '../../services/sync/types';
import { isTauriEnvironment } from '../../services/universalStore';

const LazyQrScannerModal = lazy(() =>
  import('../../components/QrScannerModal').then((mod) => ({
    default: mod.QrScannerModal,
  })),
);

type SyncTab = 'webdav' | 'gist' | 'lan' | 'backup';

export const SyncSettingsView: FC = () => {
  const [activeTab, setActiveTab] = useState<SyncTab>('webdav');
  const [provider, setProvider] = useState<SyncProviderType>('webdav');

  const [webdavUrl, setWebdavUrl] = useState('');
  const [webdavUser, setWebdavUser] = useState('');
  const [webdavPass, setWebdavPass] = useState('');
  const [webdavPath, setWebdavPath] = useState('aurora_sync.json');

  const [gistToken, setGistToken] = useState('');
  const [gistId, setGistId] = useState('');

  const [lanUrl, setLanUrl] = useState('');
  const [lanServerInfo, setLanServerInfo] = useState<{
    ip: string;
    port: number;
  } | null>(null);

  const [lastSync, setLastSync] = useState<number | null>(null);
  const [autoSync, setAutoSync] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isSearchingLan, setIsSearchingLan] = useState(false);

  const [showQrModal, setShowQrModal] = useState(false);
  const [qrCodeData, setQrCodeData] = useState('');
  const [isScannerOpen, setIsScannerOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadInitialData = async () => {
    const activeProvider = await p2pSyncService.getSyncProvider();
    setProvider(activeProvider);
    if (activeProvider !== 'none') {
      setActiveTab(activeProvider as SyncTab);
    }

    const webdavConfig = await p2pSyncService.getWebDavConfig();
    setWebdavUrl(webdavConfig.url);
    setWebdavUser(webdavConfig.username);
    setWebdavPass(webdavConfig.password);
    setWebdavPath(webdavConfig.remotePath || 'aurora_sync.json');

    const gistConfig = await p2pSyncService.getGistConfig();
    setGistToken(gistConfig.token);
    setGistId(gistConfig.gistId || '');

    const savedLanUrl = await p2pSyncService.getSyncServerUrl();
    setLanUrl(savedLanUrl);

    const autoSyncEnabled = await p2pSyncService.isAutoSyncEnabled();
    setAutoSync(autoSyncEnabled);

    const lastSyncTime = await p2pSyncService.getLastSyncTime();
    setLastSync(lastSyncTime);

    if (isTauriEnvironment()) {
      try {
        const info = await invoke<{ ip: string; port: number }>(
          'sync_server_info',
        );
        setLanServerInfo(info);
      } catch {
        setLanServerInfo(null);
      }
    }
  };

  useEffect(() => {
    void loadInitialData();
  }, []);

  const handleSaveWebDav = async () => {
    if (!webdavUrl.trim()) {
      toast.error('Introduce la URL de tu servidor WebDAV');
      return;
    }
    await p2pSyncService.setWebDavConfig({
      url: webdavUrl,
      username: webdavUser,
      password: webdavPass,
      remotePath: webdavPath,
    });
    setProvider('webdav');
    toast.success('Configuración de WebDAV guardada');
    void handleSyncNow();
  };

  const handleSaveGist = async () => {
    if (!gistToken.trim() && !gistId.trim()) {
      toast.error('Introduce tu Personal Access Token de GitHub');
      return;
    }
    await p2pSyncService.setGistConfig({
      token: gistToken,
      gistId: gistId.trim() || undefined,
    });
    setProvider('gist');
    toast.success('Configuración de GitHub Gist guardada');
    void handleSyncNow();
  };

  const handleSaveLan = async () => {
    if (!lanUrl.trim()) {
      toast.error('Introduce la URL del PC');
      return;
    }
    await p2pSyncService.setSyncServerUrl(lanUrl);
    setProvider('lan');
    toast.success('Dirección local guardada');
    void handleSyncNow();
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    const result = await p2pSyncService.testActiveConnection({
      provider: activeTab === 'backup' ? provider : activeTab,
      webdav: {
        url: webdavUrl,
        username: webdavUser,
        password: webdavPass,
        remotePath: webdavPath,
      },
      gist: {
        token: gistToken,
        gistId: gistId.trim() || undefined,
      },
    });
    const updatedGist = await p2pSyncService.getGistConfig();
    if (updatedGist.token && updatedGist.token !== gistToken) {
      setGistToken(updatedGist.token);
    }
    if (updatedGist.gistId && updatedGist.gistId !== gistId) {
      setGistId(updatedGist.gistId);
    }
    setIsTesting(false);
    if (result.success) {
      toast.success('¡Conexión exitosa con el almacenamiento!');
    } else {
      toast.error(`Fallo en la prueba de conexión: ${result.error}`);
    }
  };

  const handleSyncNow = async () => {
    setIsSyncing(true);
    const result = await p2pSyncService.syncNow();
    const updatedGist = await p2pSyncService.getGistConfig();
    if (updatedGist.token && updatedGist.token !== gistToken) {
      setGistToken(updatedGist.token);
    }
    if (updatedGist.gistId && updatedGist.gistId !== gistId) {
      setGistId(updatedGist.gistId);
    }
    setIsSyncing(false);

    if (result.success) {
      setLastSync(Date.now());
      const counts = result.syncedCounts;
      toast.success(
        `¡Sincronización completada! (${counts?.tracks ?? 0} pistas, ${counts?.artists ?? 0} artistas, ${counts?.playlists ?? 0} listas)`,
      );
    } else {
      toast.error(`Error al sincronizar: ${result.error}`);
    }
  };

  const handleToggleAutoSync = async (enabled: boolean) => {
    setAutoSync(enabled);
    await p2pSyncService.setAutoSyncEnabled(enabled);
    toast.info(
      enabled
        ? 'Sincronización automática activada'
        : 'Sincronización automática desactivada',
    );
  };

  const handleShowQr = async () => {
    const qrString = await p2pSyncService.generateQrConfigString();
    setQrCodeData(qrString);
    setShowQrModal(true);
  };

  const handleScanSuccess = async (scannedData: string) => {
    setIsScannerOpen(false);
    toast.info('Configuración detectada. Aplicando...');
    const applied = await p2pSyncService.applyQrConfigString(scannedData);
    if (applied) {
      await loadInitialData();
      toast.success('¡Configuración de sincronización importada!');
      void handleSyncNow();
    } else {
      toast.error(
        'El código QR escaneado no contiene una configuración válida',
      );
    }
  };

  const handleLanDiscovery = async () => {
    setIsSearchingLan(true);
    toast.info('Buscando Aurora en la red Wi-Fi...');
    const foundUrl = await p2pSyncService.discoverPcOnLan();
    setIsSearchingLan(false);

    if (foundUrl) {
      setLanUrl(foundUrl);
      setProvider('lan');
      toast.success(`¡Aurora encontrado en ${foundUrl}! Sincronizando...`);
      void handleSyncNow();
    } else {
      toast.error('No se encontró ningún PC con Aurora en la red local.');
    }
  };

  const handleExportBackup = async () => {
    try {
      const jsonContent = await p2pSyncService.exportLibraryBackup();
      const blob = new Blob([jsonContent], { type: 'application/json' });
      const downloadUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = downloadUrl;
      const dateIso = new Date().toISOString().slice(0, 10);
      anchor.download = `aurora_backup_${dateIso}.json`;
      anchor.click();
      URL.revokeObjectURL(downloadUrl);
      toast.success('Copia de seguridad exportada');
    } catch {
      toast.error('Error al exportar la copia de seguridad');
    }
  };

  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = async (fileEvent) => {
      const content = fileEvent.target?.result as string;
      if (!content) {
        return;
      }
      setIsSyncing(true);
      const result = await p2pSyncService.importLibraryBackup(content);
      setIsSyncing(false);

      if (result.success) {
        toast.success(
          `¡Copia restaurada! (${result.syncedCounts?.tracks ?? 0} pistas importadas)`,
        );
      } else {
        toast.error(`Error al restaurar: ${result.error}`);
      }
    };
    reader.readAsText(file);
    if (event.target) {
      event.target.value = '';
    }
  };

  const formatRelativeTime = (timestamp: number | null) => {
    if (!timestamp) {
      return 'Nunca';
    }
    const seconds = Math.floor((Date.now() - timestamp) / 1000);
    if (seconds < 60) {
      return 'Hace un momento';
    }
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) {
      return `Hace ${minutes} min`;
    }
    const hours = Math.floor(minutes / 60);
    if (hours < 24) {
      return `Hace ${hours} h`;
    }
    return new Date(timestamp).toLocaleDateString();
  };

  return (
    <div className="aurora-sync-settings mx-auto flex w-full max-w-2xl min-w-0 flex-col gap-5 p-4 md:p-6">
      {/* Top Status Card */}
      <div className="bg-card/85 flex flex-col gap-4 rounded-2xl border border-white/[0.07] p-5 shadow-[0_14px_32px_rgba(0,0,0,0.28)]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="bg-primary/14 text-primary flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.06]">
              <Cloud className="size-5" />
            </div>
            <div>
              <h2 className="font-heading text-base font-bold tracking-tight">
                Sincronización
              </h2>
              <p className="text-foreground-secondary text-xs">
                {provider === 'webdav'
                  ? 'Nube personal WebDAV / Nextcloud'
                  : provider === 'gist'
                    ? 'Nube GitHub Gist'
                    : provider === 'lan'
                      ? 'Red local (P2P Wi-Fi)'
                      : 'Sin proveedor configurado'}
              </p>
            </div>
          </div>
          <Badge
            variant="pill"
            color={isSyncing ? 'blue' : lastSync ? 'green' : 'inverted'}
            className={isSyncing ? 'animate-pulse' : undefined}
          >
            {isSyncing
              ? 'Sincronizando...'
              : lastSync
                ? 'Conectado'
                : 'Sin sincronizar'}
          </Badge>
        </div>

        <div className="text-foreground-secondary flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3.5 text-xs">
          <span>Última sincronización: {formatRelativeTime(lastSync)}</span>
          <div className="flex items-center gap-2.5">
            <span>Sincronización automática</span>
            <Toggle checked={autoSync} onChange={handleToggleAutoSync} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-3">
          <Button
            variant="default"
            size="default"
            disabled={isSyncing}
            onClick={() => void handleSyncNow()}
            className="h-10 w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold sm:col-span-1"
          >
            <RefreshCw
              size={15}
              className={isSyncing ? 'shrink-0 animate-spin' : 'shrink-0'}
            />
            <span>Sincronizar ahora</span>
          </Button>
          <div className="grid grid-cols-2 gap-2.5 sm:contents">
            <Button
              variant="secondary"
              size="default"
              onClick={() => void handleShowQr()}
              className="h-10 w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold"
              title="Compartir configuración con otro dispositivo"
            >
              <QrCode size={15} className="shrink-0" />
              <span>Compartir QR</span>
            </Button>
            <Button
              variant="secondary"
              size="default"
              onClick={() => setIsScannerOpen(true)}
              className="h-10 w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold"
              title="Escanear QR de otro dispositivo"
            >
              <Camera size={15} className="shrink-0" />
              <span>Escanear QR</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Provider Tabs */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-1.5 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab('webdav')}
          className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
            activeTab === 'webdav'
              ? 'bg-primary text-primary-foreground font-bold shadow-[0_4px_14px_rgba(20,216,163,0.28)]'
              : 'text-foreground-secondary hover:text-foreground hover:bg-white/[0.06]'
          }`}
        >
          <Cloud size={15} className="shrink-0" />
          <span>WebDAV</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('gist')}
          className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
            activeTab === 'gist'
              ? 'bg-primary text-primary-foreground font-bold shadow-[0_4px_14px_rgba(20,216,163,0.28)]'
              : 'text-foreground-secondary hover:text-foreground hover:bg-white/[0.06]'
          }`}
        >
          <Github size={15} className="shrink-0" />
          <span>GitHub</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('lan')}
          className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
            activeTab === 'lan'
              ? 'bg-primary text-primary-foreground font-bold shadow-[0_4px_14px_rgba(20,216,163,0.28)]'
              : 'text-foreground-secondary hover:text-foreground hover:bg-white/[0.06]'
          }`}
        >
          <Wifi size={15} className="shrink-0" />
          <span>Red Local</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('backup')}
          className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
            activeTab === 'backup'
              ? 'bg-primary text-primary-foreground font-bold shadow-[0_4px_14px_rgba(20,216,163,0.28)]'
              : 'text-foreground-secondary hover:text-foreground hover:bg-white/[0.06]'
          }`}
        >
          <HardDrive size={15} className="shrink-0" />
          <span>Copia manual</span>
        </button>
      </div>

      {/* Tab 1: WebDAV / Nextcloud */}
      {activeTab === 'webdav' && (
        <div className="bg-card/85 flex flex-col gap-5 rounded-2xl border border-white/[0.07] p-5">
          <div>
            <h3 className="font-heading flex items-center gap-2 text-sm font-bold">
              <Cloud size={16} className="text-primary" /> Nube Personal (WebDAV
              / Nextcloud)
            </h3>
            <p className="text-foreground-secondary mt-1 text-xs leading-relaxed">
              Compatible con Nextcloud, ownCloud, Koofr, pCloud, Seafile o
              cualquier servidor WebDAV personal.
            </p>
          </div>

          <div className="flex flex-col gap-3.5">
            <div>
              <label className="text-foreground mb-1.5 block text-xs font-semibold">
                URL del servidor WebDAV
              </label>
              <Input
                size="sm"
                placeholder="https://mi-servidor.com/remote.php/dav/files/usuario/"
                value={webdavUrl}
                onChange={(event) => setWebdavUrl(event.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-foreground mb-1.5 block text-xs font-semibold">
                  Usuario
                </label>
                <Input
                  size="sm"
                  placeholder="usuario"
                  value={webdavUser}
                  onChange={(event) => setWebdavUser(event.target.value)}
                />
              </div>
              <div>
                <label className="text-foreground mb-1.5 block text-xs font-semibold">
                  Contraseña / Token de aplicación
                </label>
                <Input
                  size="sm"
                  type="password"
                  placeholder="••••••••"
                  value={webdavPass}
                  onChange={(event) => setWebdavPass(event.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="text-foreground mb-1.5 block text-xs font-semibold">
                Nombre del archivo remoto
              </label>
              <Input
                size="sm"
                placeholder="aurora_sync.json"
                value={webdavPath}
                onChange={(event) => setWebdavPath(event.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2 sm:flex-nowrap">
            <Button
              variant="secondary"
              disabled={isTesting}
              onClick={() => void handleTestConnection()}
              className="h-10 flex-1 font-semibold"
            >
              {isTesting ? 'Probando...' : 'Probar conexión'}
            </Button>
            <Button
              variant="default"
              onClick={() => void handleSaveWebDav()}
              className="h-10 flex-1 font-semibold"
            >
              Guardar y sincronizar
            </Button>
          </div>
        </div>
      )}

      {/* Tab 2: GitHub Gist */}
      {activeTab === 'gist' && (
        <div className="bg-card/85 flex flex-col gap-5 rounded-2xl border border-white/[0.07] p-5">
          <div>
            <h3 className="font-heading flex items-center gap-2 text-sm font-bold">
              <Github size={16} className="text-primary" /> Nube GitHub Gist
              (Gratis y Privado)
            </h3>
            <p className="text-foreground-secondary mt-1 text-xs leading-relaxed">
              Guarda tu biblioteca en un Gist secreto en tu cuenta de GitHub.
              Solo necesitas un token de acceso personal con permiso
              &quot;gist&quot;.
            </p>
          </div>

          <div className="flex flex-col gap-3.5">
            <div>
              <label className="text-foreground mb-1.5 block text-xs font-semibold">
                Token de acceso personal (PAT)
              </label>
              <Input
                size="sm"
                type="password"
                placeholder="ghp_xxxxxxxxxxxx"
                value={gistToken}
                onChange={(event) => setGistToken(event.target.value)}
              />
            </div>

            <div>
              <label className="text-foreground mb-1.5 block text-xs font-semibold">
                ID del Gist (Opcional)
              </label>
              <Input
                size="sm"
                placeholder="Se creará automáticamente si lo dejas vacío"
                value={gistId}
                onChange={(event) => setGistId(event.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2 sm:flex-nowrap">
            <Button
              variant="secondary"
              disabled={isTesting}
              onClick={() => void handleTestConnection()}
              className="h-10 flex-1 font-semibold"
            >
              {isTesting ? 'Probando...' : 'Probar conexión'}
            </Button>
            <Button
              variant="default"
              onClick={() => void handleSaveGist()}
              className="h-10 flex-1 font-semibold"
            >
              Guardar y sincronizar
            </Button>
          </div>
        </div>
      )}

      {/* Tab 3: Red Local LAN */}
      {activeTab === 'lan' && (
        <div className="bg-card/85 flex flex-col gap-5 rounded-2xl border border-white/[0.07] p-5">
          <div>
            <h3 className="font-heading flex items-center gap-2 text-sm font-bold">
              <Wifi size={16} className="text-primary" /> Red Local (Wi-Fi)
            </h3>
            <p className="text-foreground-secondary mt-1 text-xs leading-relaxed">
              Sincronización directa entre dispositivos en la misma red local.
            </p>
          </div>

          {lanServerInfo && (
            <div className="flex flex-col gap-1 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3.5">
              <span className="text-foreground text-xs font-semibold">
                Servidor de sincronización PC:
              </span>
              <code className="text-primary font-mono text-xs">
                http://{lanServerInfo.ip}:{lanServerInfo.port}
              </code>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <label className="text-foreground text-xs font-semibold">
              Dirección del servidor PC
            </label>
            <div className="flex gap-2">
              <Input
                size="sm"
                placeholder="http://192.168.1.50:4122"
                value={lanUrl}
                onChange={(event) => setLanUrl(event.target.value)}
                className="flex-1"
              />
              <Button
                variant="secondary"
                disabled={isSearchingLan}
                onClick={() => void handleLanDiscovery()}
                className="flex h-10 shrink-0 items-center gap-1.5 px-4 font-semibold"
              >
                <Search
                  size={15}
                  className={isSearchingLan ? 'animate-spin' : ''}
                />
                Buscar en Wi-Fi
              </Button>
            </div>
          </div>

          <div className="pt-2">
            <Button
              variant="default"
              onClick={() => void handleSaveLan()}
              className="h-10 w-full font-semibold"
            >
              Guardar y conectar
            </Button>
          </div>
        </div>
      )}

      {/* Tab 4: Copia de Seguridad */}
      {activeTab === 'backup' && (
        <div className="bg-card/85 flex flex-col gap-5 rounded-2xl border border-white/[0.07] p-5">
          <div>
            <h3 className="font-heading flex items-center gap-2 text-sm font-bold">
              <HardDrive size={16} className="text-primary" /> Copia de
              Seguridad Manual
            </h3>
            <p className="text-foreground-secondary mt-1 text-xs leading-relaxed">
              Exporta tu biblioteca completa a un archivo .json para guardarlo
              en Drive o enviártelo por mensaje.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <Button
              variant="secondary"
              onClick={() => void handleExportBackup()}
              className="flex h-24 flex-col items-center justify-center gap-2 rounded-2xl text-xs font-semibold transition-transform active:scale-[0.98]"
            >
              <Download size={22} className="text-primary" />
              <span>Exportar archivo</span>
            </Button>

            <Button
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-24 flex-col items-center justify-center gap-2 rounded-2xl text-xs font-semibold transition-transform active:scale-[0.98]"
            >
              <Upload size={22} className="text-primary" />
              <span>Importar archivo</span>
            </Button>
            <input
              type="file"
              ref={fileInputRef}
              accept=".json,application/json"
              onChange={handleFileImport}
              className="hidden"
            />
          </div>
        </div>
      )}

      {/* QR Modal for sharing config */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
          <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-3xl border border-white/[0.1] bg-[#10141e]/96 p-6 shadow-[0_24px_60px_rgba(0,0,0,0.65)] backdrop-blur-2xl">
            <h3 className="font-heading text-base font-bold">
              Escanear Configuración
            </h3>
            <p className="text-foreground-secondary text-center text-xs leading-relaxed">
              Abre Aurora en tu móvil, pulsa &quot;Escanear QR&quot; en este
              menú y apunta a este código para vincularlos al instante.
            </p>
            <div className="rounded-2xl bg-white p-4 shadow-md">
              <QRCodeSVG value={qrCodeData} size={220} level="M" />
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowQrModal(false)}
              className="mt-2 w-full rounded-full"
            >
              Cerrar
            </Button>
          </div>
        </div>
      )}

      {/* QR Scanner Modal for mobile camera */}
      {isScannerOpen && (
        <Suspense fallback={null}>
          <LazyQrScannerModal
            isOpen={isScannerOpen}
            onClose={() => setIsScannerOpen(false)}
            onScan={(scanned) => void handleScanSuccess(scanned)}
          />
        </Suspense>
      )}
    </div>
  );
};
