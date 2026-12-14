import {
  BoomBox,
  MonitorPlay,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { FC } from 'react';

import { RepeatMode } from '@aurora/model';

import { Button } from '..';
import { cn } from '../../utils';
import { Tooltip } from '../Tooltip';

type PlayerBarControlsLabels = {
  shuffleOn?: string;
  shuffleOff?: string;
  repeatOff?: string;
  repeatAll?: string;
  repeatOne?: string;
  discoveryOn?: string;
  discoveryOff?: string;
  videoOn?: string;
  videoOff?: string;
};

const REPEAT_LABEL_KEY: Record<RepeatMode, keyof PlayerBarControlsLabels> = {
  off: 'repeatOff',
  all: 'repeatAll',
  one: 'repeatOne',
};

type PlayerBarControlsProps = {
  isPlaying?: boolean;
  isShuffleActive?: boolean;
  isDiscoveryActive?: boolean;
  isVideoActive?: boolean;
  repeatMode?: RepeatMode;
  labels: PlayerBarControlsLabels;
  onPlayPause: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onShuffleToggle: () => void;
  onRepeatToggle: () => void;
  onDiscoveryToggle?: () => void;
  onVideoToggle?: () => void;
  showDiscovery: boolean;
  className?: string;
};

export const PlayerBarControls: FC<PlayerBarControlsProps> = ({
  isPlaying = false,
  isShuffleActive = false,
  isDiscoveryActive = false,
  isVideoActive = false,
  repeatMode = 'off',
  labels,
  onPlayPause,
  onNext,
  onPrevious,
  onShuffleToggle,
  onRepeatToggle,
  onDiscoveryToggle,
  onVideoToggle,
  showDiscovery,
  className = '',
}) => (
  <div
    className={cn('flex items-center justify-center gap-1 sm:gap-2', className)}
  >
    <Tooltip
      content={isShuffleActive ? labels?.shuffleOn : labels?.shuffleOff}
      side="top"
    >
      <Button
        size="icon-sm"
        className={cn('relative sm:size-9', {
          'text-primary hover:text-primary after:bg-primary after:absolute after:bottom-0.5 after:left-1/2 after:size-1 after:-translate-x-1/2 after:rounded-full':
            isShuffleActive,
        })}
        variant={isShuffleActive ? 'default' : 'text'}
        onClick={onShuffleToggle}
        data-testid="player-shuffle-button"
      >
        <Shuffle size={16} />
      </Button>
    </Tooltip>
    <Button
      size="icon-sm"
      className="sm:size-9"
      variant="text"
      onClick={onPrevious}
    >
      <SkipBack size={18} />
    </Button>
    <Button
      size="icon-sm"
      className="bg-foreground text-background h-9 w-9 rounded-full shadow-none transition-transform hover:scale-105 active:scale-95 sm:size-9"
      variant="noShadow"
      onClick={onPlayPause}
      data-testid={isPlaying ? 'player-pause-button' : 'player-play-button'}
    >
      {isPlaying ? (
        <Pause size={17} className="fill-current" />
      ) : (
        <Play size={17} className="ml-0.5 fill-current" />
      )}
    </Button>
    <Button
      size="icon-sm"
      className="sm:size-9"
      variant="text"
      onClick={onNext}
      data-testid="player-next-button"
    >
      <SkipForward size={18} />
    </Button>
    <Tooltip content={labels?.[REPEAT_LABEL_KEY[repeatMode]]} side="top">
      <Button
        size="icon-sm"
        className={cn('relative sm:size-9', {
          'text-primary hover:text-primary after:bg-primary after:absolute after:bottom-0.5 after:left-1/2 after:size-1 after:-translate-x-1/2 after:rounded-full':
            repeatMode !== 'off',
        })}
        variant={repeatMode !== 'off' ? 'default' : 'text'}
        onClick={onRepeatToggle}
        data-testid="player-repeat-button"
      >
        {repeatMode === 'one' && <Repeat1 size={16} />}
        {repeatMode !== 'one' && <Repeat size={16} />}
      </Button>
    </Tooltip>
    {showDiscovery && (
      <Tooltip
        content={isDiscoveryActive ? labels?.discoveryOn : labels?.discoveryOff}
        side="top"
      >
        <Button
          size="icon-sm"
          className="sm:size-10"
          variant={isDiscoveryActive ? 'default' : 'text'}
          onClick={onDiscoveryToggle}
          data-testid="player-discovery-button"
        >
          <BoomBox size={16} />
        </Button>
      </Tooltip>
    )}
    {onVideoToggle && (
      <Tooltip
        content={
          isVideoActive
            ? (labels?.videoOn ?? 'Ocultar videoclip')
            : (labels?.videoOff ?? 'Ver videoclip')
        }
        side="top"
      >
        <Button
          size="icon-sm"
          className="sm:size-10"
          variant={isVideoActive ? 'default' : 'text'}
          onClick={onVideoToggle}
          data-testid="player-video-button"
        >
          <MonitorPlay size={16} />
        </Button>
      </Tooltip>
    )}
  </div>
);
