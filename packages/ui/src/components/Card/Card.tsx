import { Disc3, Play } from 'lucide-react';
import { FC, ReactNode } from 'react';

import { cn } from '../../utils';
import { ImageReveal } from '../ImageReveal';

type CardProps = {
  src?: string;
  image?: ReactNode;
  title?: string;
  subtitle?: string;
  className?: string;
  onClick?: () => void;
  imageReveal?: boolean;
  action?: ReactNode;
};

export const Card: FC<CardProps> = ({
  src,
  image,
  title,
  subtitle,
  className,
  onClick,
  imageReveal = true,
  action,
}) => {
  const Tag = action ? 'div' : 'button';

  return (
    <Tag
      type={action ? undefined : 'button'}
      role={action && onClick ? 'button' : undefined}
      tabIndex={action && onClick ? 0 : undefined}
      data-testid="card"
      className={cn(
        'group hover:bg-background-tertiary focus-visible:outline-primary relative flex w-full max-w-[12.25rem] cursor-pointer flex-col items-stretch gap-3 rounded-xl bg-transparent p-3 text-left transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98]',
        className,
      )}
      onClick={onClick}
      onKeyDown={
        action && onClick
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      <div className="bg-background-tertiary relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg">
        {action && (
          <div
            className="absolute top-2 right-2 z-20"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
          >
            {action}
          </div>
        )}
        {image ?? (
          <ImageReveal
            enabled={imageReveal}
            src={src}
            alt={title}
            className="absolute inset-0"
            imgClassName="h-full w-full object-cover"
            placeholder={
              <Disc3
                size={44}
                className="text-foreground-secondary opacity-40"
              />
            }
          />
        )}
        {onClick && (
          <div className="bg-primary text-primary-foreground pointer-events-none absolute right-2 bottom-2 z-10 flex size-11 translate-y-2 items-center justify-center rounded-full opacity-0 shadow-md transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0 group-hover:opacity-100">
            <Play className="ml-0.5 size-4 fill-current" aria-hidden="true" />
          </div>
        )}
      </div>

      {(title || subtitle) && (
        <div className="min-w-0 px-0.5">
          {title && (
            <div
              data-testid="card-title"
              className="text-foreground line-clamp-2 text-sm leading-snug font-semibold break-normal [overflow-wrap:anywhere] whitespace-normal"
            >
              {title}
            </div>
          )}
          {subtitle && (
            <div className="text-foreground-secondary mt-1 line-clamp-1 text-xs leading-tight break-normal [overflow-wrap:anywhere] whitespace-normal">
              {subtitle}
            </div>
          )}
        </div>
      )}
    </Tag>
  );
};
