import { EllipsisVerticalIcon, PlayIcon, PlusIcon } from 'lucide-react';
import type { FC, ReactNode } from 'react';

import { useTranslation } from '@aurora/i18n';
import type { Track } from '@aurora/model';
import { Button, cn, Popover } from '@aurora/ui';

import { useQueueActions } from '../../../hooks/useQueueActions';
import { playbackManager } from '../../../services/playback';

type PlaylistActionsProps = {
  tracks: Track[];
  menuItems?: ReactNode;
  className?: string;
};

export const PlaylistActions: FC<PlaylistActionsProps> = ({
  tracks,
  menuItems,
  className,
}) => {
  const { t } = useTranslation('playlists');
  const { addToQueue, clearQueue } = useQueueActions();

  const handlePlayAll = () => {
    clearQueue();
    addToQueue(tracks);
    playbackManager.play();
  };

  const handleAddToQueue = () => {
    addToQueue(tracks);
  };

  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <Button
        onClick={handlePlayAll}
        data-testid="play-all-button"
        className="rounded-full px-5 shadow-[0_8px_22px_rgba(20,216,163,0.22)]"
      >
        <PlayIcon size={16} className="fill-current" />
        {t('play')}
      </Button>
      <Popover
        className="relative"
        panelClassName="p-0"
        trigger={
          <Button
            variant="secondary"
            size="icon"
            className="rounded-full"
            data-testid="playlist-actions-button"
          >
            <EllipsisVerticalIcon size={16} />
          </Button>
        }
        anchor="bottom start"
      >
        <Popover.Menu>
          <Popover.Item
            icon={<PlusIcon size={16} />}
            onClick={handleAddToQueue}
            data-testid="add-to-queue-action"
          >
            {t('addToQueue')}
          </Popover.Item>
          {menuItems}
        </Popover.Menu>
      </Popover>
    </div>
  );
};
