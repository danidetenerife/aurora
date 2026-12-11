import { PencilIcon } from 'lucide-react';
import type { FC, ReactNode } from 'react';

import { useTranslation } from '@aurora/i18n';
import type { Playlist } from '@aurora/model';
import { Badge, Button, cn, Input, Textarea, Tooltip } from '@aurora/ui';

import { PlaylistArtwork } from './PlaylistArtwork';
import { usePlaylistDetailHeader } from './usePlaylistDetailHeader';

type PlaylistDetailHeaderProps = {
  playlist: Playlist;
  thumbnails?: string[];
  className?: string;
  children?: ReactNode;
};

export const PlaylistDetailHeader: FC<PlaylistDetailHeaderProps> = ({
  playlist,
  thumbnails,
  className,
  children,
}) => {
  const { t } = useTranslation('playlists');
  const {
    isEditing,
    editName,
    setEditName,
    editDescription,
    setEditDescription,
    startEditing,
    save,
    cancel,
  } = usePlaylistDetailHeader(playlist);

  const backdropUrl = thumbnails?.[0];

  return (
    <div
      className={cn(
        'aurora-hero-stage relative flex flex-col gap-6 overflow-hidden rounded-3xl border border-white/[0.09] p-6 sm:p-7 md:flex-row md:items-end',
        className,
      )}
    >
      {backdropUrl && (
        <img
          src={backdropUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 size-full scale-125 object-cover opacity-22 blur-3xl saturate-150"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0c1018]/92 via-[#0f1420]/80 to-[#0e121c]/55"
      />

      {!playlist.isReadOnly && !isEditing && (
        <Button
          variant="secondary"
          size="icon-sm"
          className="absolute top-4 right-4 z-20 rounded-full border-white/[0.12] bg-white/[0.07] backdrop-blur-md hover:bg-white/[0.14]"
          onClick={startEditing}
          data-testid="edit-playlist-button"
        >
          <PencilIcon size={14} />
        </Button>
      )}
      {playlist.isReadOnly && playlist.origin && (
        <div className="absolute top-4 right-4 z-20">
          <Tooltip
            content={t('readOnlyTooltip', { source: playlist.origin.provider })}
            side="bottom"
          >
            <Badge variant="pill" color="cyan" data-testid="read-only-badge">
              {t('readOnlyBadge', { source: playlist.origin.provider })}
            </Badge>
          </Tooltip>
        </div>
      )}
      <div className="bg-card relative z-10 h-48 w-48 shrink-0 overflow-hidden rounded-2xl border border-white/[0.12] shadow-[0_18px_42px_rgba(0,0,0,0.65)] select-none sm:h-56 sm:w-56">
        <PlaylistArtwork name={playlist.name} thumbnails={thumbnails} />
      </div>

      <div className="relative z-10 flex min-w-0 flex-1 flex-col gap-4">
        {isEditing ? (
          <div className="flex flex-col gap-3">
            <Input
              value={editName}
              onChange={(event) => setEditName(event.target.value)}
              data-testid="playlist-detail-title-input"
              className="font-heading text-2xl font-semibold sm:text-3xl"
            />
            <Textarea
              value={editDescription}
              onChange={(event) => setEditDescription(event.target.value)}
              placeholder={t('descriptionPlaceholder')}
              data-testid="playlist-detail-description-input"
              className="min-h-[4rem] text-sm sm:text-base"
            />
            <div className="flex gap-2">
              <Button
                variant="default"
                onClick={save}
                data-testid="save-edit-button"
                className="rounded-full px-5"
              >
                {t('common:actions.save')}
              </Button>
              <Button
                variant="secondary"
                onClick={cancel}
                data-testid="cancel-edit-button"
                className="rounded-full px-4"
              >
                {t('common:actions.cancel')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <span className="text-primary inline-flex w-fit items-center rounded-full border border-white/[0.1] bg-white/[0.06] px-3 py-0.5 text-xs font-semibold backdrop-blur-md">
              {t('navigation:playlists', 'Lista de reproducción')}
            </span>
            <h1
              className="aurora-hero-heading font-heading text-3xl leading-tight font-semibold tracking-tight sm:text-5xl"
              data-testid="playlist-detail-title"
            >
              {playlist.name}
            </h1>
            {playlist.description && (
              <p
                className="text-foreground-secondary max-w-2xl text-sm leading-relaxed sm:text-base"
                data-testid="playlist-detail-description"
              >
                {playlist.description}
              </p>
            )}
          </div>
        )}

        {children}
      </div>
    </div>
  );
};
