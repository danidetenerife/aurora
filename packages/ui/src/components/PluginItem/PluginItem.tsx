import {
  ArrowUpCircle,
  RotateCw as RotateCwIcon,
  Settings as SettingsIcon,
  Trash as TrashIcon,
  TriangleAlert as TriangleAlertIcon,
} from 'lucide-react';
import { FC, ReactNode } from 'react';

import '../../styles.css';

import { cn } from '../../utils';
import { Badge } from '../Badge';
import { Box } from '../Box';
import { Button } from '../Button';

type PluginItemProps = {
  name: string;
  author: string;
  description: string;
  version?: string;
  updateAvailable?: boolean;
  icon?: ReactNode;
  onViewDetails?: () => void;
  className?: string;
  disabled?: boolean;
  warning?: boolean;
  warningText?: string;
  rightAccessory?: ReactNode;
  loadTimeMs?: number;
  onReload?: () => void;
  onRemove?: () => void;
  reloadDisabled?: boolean;
  removeDisabled?: boolean;
  isLoading?: boolean;
  labels?: {
    by?: string;
    updateAvailable?: string;
  };
};

export const PluginItem: FC<PluginItemProps> = ({
  name,
  author,
  description,
  version,
  updateAvailable = false,
  icon,
  onViewDetails,
  className,
  disabled = false,
  warning = false,
  warningText,
  rightAccessory,
  loadTimeMs,
  onReload,
  onRemove,
  reloadDisabled = false,
  removeDisabled = false,
  isLoading = false,
  labels = {},
}) => (
  <div className="flex w-full flex-col gap-2 sm:flex-row">
    <Box
      data-testid="plugin-item"
      variant={warning ? 'warning' : 'tertiary'}
      className={cn(
        {
          'ring-accent-orange/70 cursor-default ring-1 select-none ring-inset':
            warning,
          'opacity-50': disabled && !isLoading,
        },
        'bg-card/85 relative flex flex-1 cursor-default flex-col gap-3 overflow-hidden rounded-2xl border border-white/[0.07] p-3.5 transition-all duration-200 hover:border-white/[0.12] sm:p-4',
        className,
      )}
      aria-busy={isLoading}
    >
      <div className="flex w-full items-start gap-3">
        {icon && (
          <Box
            variant="tertiary"
            className="h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.04] p-0 sm:h-12 sm:w-12"
          >
            {icon}
          </Box>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-heading text-foreground inline-flex flex-wrap items-baseline gap-1.5 text-base leading-tight font-bold select-none sm:text-lg">
              <span data-testid="plugin-name">{name}</span>
              <span className="text-foreground-secondary font-sans text-xs font-normal select-none sm:text-sm">
                <span className="mr-1 opacity-60">{labels.by ?? 'by'}</span>
                <span data-testid="plugin-author">{author}</span>
              </span>
            </h3>
            {rightAccessory && (
              <div
                className={cn('shrink-0', { 'pointer-events-none': isLoading })}
              >
                {rightAccessory}
              </div>
            )}
          </div>
          <p
            data-testid="plugin-description"
            className="text-foreground-secondary mt-1.5 text-xs leading-relaxed select-none sm:text-sm"
          >
            {description}
          </p>
        </div>
      </div>

      <div className="mt-1 flex items-center justify-between border-t border-white/[0.06] pt-2.5">
        <span
          data-testid="plugin-version"
          className="text-foreground-secondary flex flex-wrap items-center gap-1.5 text-xs font-normal sm:text-sm"
        >
          {loadTimeMs && (
            <Badge color="purple" variant="pill">
              {loadTimeMs}ms
            </Badge>
          )}
          {version && (
            <Badge color="inverted" variant="pill">
              v{version}
            </Badge>
          )}
          {updateAvailable && (
            <Badge
              data-testid="plugin-update-available"
              variant="pill"
              color="green"
              className="flex flex-row gap-1"
            >
              <ArrowUpCircle size={12} />
              {labels.updateAvailable ?? 'Update available'}
            </Badge>
          )}
        </span>

        <div className="flex shrink-0 items-center gap-1.5">
          {onViewDetails && (
            <Button
              data-testid="plugin-action-view-details"
              variant="secondary"
              size="icon-sm"
              onClick={onViewDetails}
              disabled={disabled || isLoading}
            >
              <SettingsIcon size={16} />
            </Button>
          )}
          {onReload && !isLoading && (
            <Button
              data-testid="plugin-action-reload"
              variant="secondary"
              size="icon-sm"
              onClick={onReload}
              disabled={reloadDisabled}
            >
              <RotateCwIcon size={16} />
            </Button>
          )}
          {onRemove && !isLoading && (
            <Button
              data-testid="plugin-action-remove"
              size="icon-sm"
              intent="danger"
              onClick={onRemove}
              disabled={removeDisabled}
            >
              <TrashIcon size={16} />
            </Button>
          )}
        </div>
      </div>

      {isLoading && (
        <div className="bg-stripes-diagonal absolute right-0 bottom-0 left-0 h-1" />
      )}

      {(warning || warningText) && !isLoading && (
        <Box
          shadow="none"
          variant="tertiary"
          className="border-accent-orange/25 bg-accent-orange/[0.08] flex-row items-center justify-start gap-2 rounded-xl border px-3 py-2 text-xs"
        >
          <TriangleAlertIcon
            size={15}
            className="text-accent-orange shrink-0"
          />
          <span>{warningText}</span>
        </Box>
      )}
    </Box>
  </div>
);
