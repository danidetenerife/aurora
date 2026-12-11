import { Check, Download } from 'lucide-react';
import { ComponentProps, FC } from 'react';

import { cn } from '../../utils';
import { Badge } from '../Badge';
import { Box } from '../Box';
import { Button } from '../Button';
import { Loader } from '../Loader';

type PluginStoreItemProps = Omit<ComponentProps<'div'>, 'children'> & {
  name: string;
  description: string;
  author: string;
  // TODO: Remove category after registry migration to categories
  category?: string;
  categories?: string[];
  version?: string;
  isInstalled?: boolean;
  isInstalling?: boolean;
  onInstall: () => void;
  labels?: {
    install?: string;
    installing?: string;
    installed?: string;
    by?: string;
  };
  icon?: string;
};

export const PluginStoreItem: FC<PluginStoreItemProps> = ({
  name,
  description,
  author,
  category,
  categories,
  version,
  isInstalled = false,
  isInstalling = false,
  onInstall,
  labels = {},
  icon,
  className,
  ...props
}) => {
  const {
    install = 'Install',
    installing = 'Installing',
    installed = 'Installed',
    by = 'by',
  } = labels;

  return (
    <Box
      data-testid="plugin-store-item"
      variant="tertiary"
      className={cn(
        'bg-card/85 flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.07] p-4 transition-colors hover:border-white/[0.13] sm:flex-row sm:items-center sm:gap-4',
        className,
      )}
      {...props}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        {icon && (
          <img
            src={icon}
            alt=""
            className="h-12 w-12 shrink-0 rounded-xl border border-white/[0.08] bg-white/[0.04] object-contain p-1"
            draggable={false}
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-heading text-foreground inline-flex flex-wrap items-baseline gap-2 text-base leading-tight font-bold select-none sm:text-lg">
              <span data-testid="plugin-store-item-name">{name}</span>
              <span className="text-foreground-secondary font-sans text-xs font-normal select-none sm:text-sm">
                <span className="mr-1 opacity-60">{by}</span>
                <span data-testid="plugin-store-item-author">{author}</span>
              </span>
            </h3>
            {version && (
              <Badge
                data-testid="plugin-store-item-version"
                color="inverted"
                variant="pill"
              >
                v{version}
              </Badge>
            )}
            {(categories ?? (category ? [category] : [])).map((cat) => (
              <Badge key={cat} variant="pill" color="cyan">
                {cat}
              </Badge>
            ))}
          </div>
          <p
            data-testid="plugin-store-item-description"
            className="text-foreground-secondary line-clamp-2 text-xs sm:text-sm"
          >
            {description}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-end sm:justify-start">
        {isInstalling ? (
          <Button
            disabled
            variant="secondary"
            size="sm"
            className="w-28 rounded-full"
          >
            <Loader size="sm" />
            <span className="ml-2">{installing}</span>
          </Button>
        ) : isInstalled ? (
          <Button
            disabled
            variant="secondary"
            size="sm"
            className="w-28 rounded-full opacity-70"
          >
            <Check size={16} />
            <span className="ml-2">{installed}</span>
          </Button>
        ) : (
          <Button onClick={onInstall} size="sm" className="w-28 rounded-full">
            <Download size={16} />
            <span className="ml-2">{install}</span>
          </Button>
        )}
      </div>
    </Box>
  );
};
