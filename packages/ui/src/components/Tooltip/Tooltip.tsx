import {
  autoUpdate,
  flip,
  offset,
  shift,
  useFloating,
} from '@floating-ui/react-dom';
import { FC, PropsWithChildren, ReactNode, useState } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '../../utils';

const TOOLTIP_OFFSET_PX = 12;
const VIEWPORT_PADDING_PX = 8;

type TooltipSide = 'top' | 'right' | 'bottom' | 'left';

type TooltipProps = PropsWithChildren<{
  content: ReactNode;
  side?: TooltipSide;
  disabled?: boolean;
  className?: string;
  wrapperClassName?: string;
}>;

export const Tooltip: FC<TooltipProps> = ({
  children,
  content,
  side = 'right',
  disabled = false,
  className,
  wrapperClassName,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const { refs, floatingStyles } = useFloating({
    placement: side,
    open: isOpen,
    middleware: [
      offset(TOOLTIP_OFFSET_PX),
      flip(),
      shift({ padding: VIEWPORT_PADDING_PX }),
    ],
    whileElementsMounted: autoUpdate,
  });

  return (
    <div
      ref={refs.setReference}
      className={wrapperClassName}
      onPointerEnter={
        disabled
          ? undefined
          : (event) => {
              if (event.pointerType === 'touch') {
                return;
              }
              setIsOpen(true);
            }
      }
      onPointerLeave={disabled ? undefined : () => setIsOpen(false)}
      onPointerDown={() => setIsOpen(false)}
      onClick={() => setIsOpen(false)}
    >
      {children}
      {isOpen &&
        !disabled &&
        createPortal(
          <div
            ref={refs.setFloating}
            role="tooltip"
            style={floatingStyles}
            className={cn(
              'text-foreground pointer-events-none z-50 rounded-xl border border-white/[0.1] bg-[#131825]/96 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shadow-[0_12px_28px_rgba(0,0,0,0.5)] backdrop-blur-xl',
              className,
            )}
          >
            {content}
          </div>,
          document.body,
        )}
    </div>
  );
};
