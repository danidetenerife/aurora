import { FC } from 'react';
import { Toaster as SonnerToaster } from 'sonner';

type ToasterProps = {
  position?:
    | 'top-left'
    | 'top-right'
    | 'top-center'
    | 'bottom-left'
    | 'bottom-right'
    | 'bottom-center';
  richColors?: boolean;
  expand?: boolean;
  closeButton?: boolean;
  offset?:
    | string
    | number
    | {
        top?: string | number;
        bottom?: string | number;
        left?: string | number;
        right?: string | number;
      };
  mobileOffset?:
    | string
    | number
    | {
        top?: string | number;
        bottom?: string | number;
        left?: string | number;
        right?: string | number;
      };
};

const ToasterImpl: FC<ToasterProps> = ({
  position = 'bottom-right',
  richColors = false,
  expand = false,
  closeButton = false,
  offset,
  mobileOffset = { bottom: '120px', top: '32px' },
}) => {
  return (
    <SonnerToaster
      style={{ fontFamily: 'inherit', overflowWrap: 'anywhere' }}
      position={position}
      richColors={richColors}
      expand={expand}
      closeButton={closeButton}
      offset={offset}
      mobileOffset={mobileOffset}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'bg-[#131825]/95 text-foreground border border-white/[0.12] font-medium shadow-[0_18px_42px_rgba(0,0,0,0.55)] backdrop-blur-xl rounded-2xl text-sm flex items-center gap-2.5 px-4 py-3.5 w-80 [&:has(button)]:justify-between select-none z-50',
          description: 'font-normal text-foreground-secondary text-xs',
          actionButton:
            'font-semibold text-xs h-7 px-3 bg-primary text-primary-foreground rounded-full shrink-0 cursor-pointer hover:brightness-105',
          cancelButton:
            'font-medium text-xs h-7 px-3 bg-white/[0.08] text-foreground border border-white/[0.1] rounded-full shrink-0 cursor-pointer hover:bg-white/[0.12]',
          loading:
            '[&[data-sonner-toast]_[data-icon]]:flex [&[data-sonner-toast]_[data-icon]]:size-4 [&[data-sonner-toast]_[data-icon]]:relative [&[data-sonner-toast]_[data-icon]]:justify-start [&[data-sonner-toast]_[data-icon]]:items-center [&[data-sonner-toast]_[data-icon]]:flex-shrink-0',
          success:
            '!bg-[#0d1f1b]/95 !text-foreground !border !border-primary/40 [&_[data-icon]]:text-primary',
          error:
            '!bg-[#231216]/95 !text-foreground !border !border-accent-red/45 [&_[data-icon]]:text-accent-red',
          warning:
            '!bg-[#241a10]/95 !text-foreground !border !border-accent-orange/45 [&_[data-icon]]:text-accent-orange',
          info: '!bg-[#101c26]/95 !text-foreground !border !border-accent-cyan/40 [&_[data-icon]]:text-accent-cyan',
        },
      }}
    />
  );
};

export const Toaster = ToasterImpl;
