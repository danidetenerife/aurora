import { useNavigate } from '@tanstack/react-router';
import {
  Bell,
  BellOff,
  Laptop,
  Mic2,
  Music,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { FC, useState } from 'react';

import {
  AppNotification,
  NotificationType,
  useNotificationStore,
} from '../stores/notificationStore';
import { useSettingsModalStore } from '../stores/settingsModalStore';

export const MobileNotificationsSheet: FC = () => {
  const navigate = useNavigate();
  const { isOpen, close, notifications, clearAll } = useNotificationStore();
  const openSettings = useSettingsModalStore((state) => state.open);
  const [filter, setFilter] = useState<'all' | NotificationType>('all');

  if (!isOpen) {
    return null;
  }

  const filteredNotifications =
    filter === 'all'
      ? notifications
      : notifications.filter((notif) => notif.type === filter);

  const getIcon = (type: NotificationType) => {
    switch (type) {
      case 'music':
        return (
          <div className="bg-primary/15 text-primary flex size-10 shrink-0 items-center justify-center rounded-xl">
            <Music className="size-5" />
          </div>
        );
      case 'update':
        return (
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-purple-500/20 text-purple-400">
            <Sparkles className="size-5" />
          </div>
        );
      case 'sync':
        return (
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-400">
            <Laptop className="size-5" />
          </div>
        );
      case 'podcast':
        return (
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400">
            <Mic2 className="size-5" />
          </div>
        );
    }
  };

  const handleClickNotification = (notif: AppNotification) => {
    close();
    if (notif.type === 'update') {
      openSettings('whats-new');
    } else if (notif.type === 'sync') {
      openSettings('sync');
    } else if (notif.link) {
      void navigate({ to: notif.link as never });
    }
  };

  return (
    <>
      <div
        data-testid="notifications-backdrop"
        className="animate-in fade-in fixed inset-0 z-[70] bg-black/75 duration-200"
        onClick={close}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Centro de notificaciones"
        data-testid="notifications-sheet"
        className="animate-in slide-in-from-bottom bg-background-secondary border-border text-foreground fixed inset-x-0 bottom-0 z-[70] flex max-h-[85vh] flex-col rounded-t-2xl border-t p-5 pb-[max(2.5rem,calc(env(safe-area-inset-bottom,0px)+2rem))] shadow-xl duration-200 select-none md:inset-auto md:top-1/2 md:left-1/2 md:w-full md:max-w-md md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl md:border md:pb-6"
      >
        <div className="bg-border-input mx-auto mb-4 h-1 w-10 rounded-full md:hidden" />

        <div className="border-border flex items-center justify-between border-b pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="bg-background-input text-primary flex size-8 items-center justify-center rounded-full">
              <Bell className="size-4" />
            </div>
            <h2 className="font-heading text-foreground text-lg font-bold tracking-tight">
              Notificaciones
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={clearAll}
                className="bg-background-input text-foreground-secondary hover:bg-border-input hover:text-foreground flex size-8 cursor-pointer items-center justify-center rounded-full transition-colors active:scale-95"
                title="Limpiar todas"
                aria-label="Limpiar todas las notificaciones"
              >
                <Trash2 className="size-4" />
              </button>
            )}
            <button
              type="button"
              onClick={close}
              className="bg-background-input text-foreground-secondary hover:bg-border-input hover:text-foreground flex size-8 cursor-pointer items-center justify-center rounded-full transition-colors active:scale-95"
              aria-label="Cerrar notificaciones"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto py-3">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors active:scale-95 ${
              filter === 'all'
                ? 'bg-foreground text-background'
                : 'bg-background-input text-foreground hover:bg-border-input'
            }`}
          >
            Todas
          </button>
          <button
            type="button"
            onClick={() => setFilter('music')}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors active:scale-95 ${
              filter === 'music'
                ? 'bg-foreground text-background'
                : 'bg-background-input text-foreground hover:bg-border-input'
            }`}
          >
            Música
          </button>
          <button
            type="button"
            onClick={() => setFilter('update')}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors active:scale-95 ${
              filter === 'update'
                ? 'bg-foreground text-background'
                : 'bg-background-input text-foreground hover:bg-border-input'
            }`}
          >
            Actualizaciones
          </button>
        </div>

        {/* Notifications List */}
        <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
          {filteredNotifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-zinc-400">
              <div className="mb-3 flex size-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
                <BellOff className="size-7 opacity-40" />
              </div>
              <p className="text-sm font-semibold text-zinc-200">
                Sin notificaciones
              </p>
              <p className="mt-1 max-w-[240px] text-xs text-zinc-400">
                Te avisaremos cuando haya novedades, música recomendada o
                eventos del sistema.
              </p>
            </div>
          ) : (
            filteredNotifications.map((notif) => (
              <div
                key={notif.id}
                role="button"
                tabIndex={0}
                onClick={() => handleClickNotification(notif)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    handleClickNotification(notif);
                  }
                }}
                className="group flex cursor-pointer items-start gap-3 rounded-2xl border border-white/5 bg-white/[0.03] p-3.5 transition-all hover:border-white/15 hover:bg-white/[0.06] active:scale-[0.98]"
              >
                {getIcon(notif.type)}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate text-xs font-bold text-white">
                      {notif.title}
                    </h3>
                    <span className="shrink-0 text-[10px] text-zinc-400">
                      {notif.timestamp}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-300">
                    {notif.description}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
        <div
          className="pointer-events-none h-6 shrink-0 select-none md:hidden"
          aria-hidden="true"
        />
      </div>
    </>
  );
};
