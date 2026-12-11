import { PanelLeft, PanelRight } from 'lucide-react';
import { motion } from 'motion/react';
import { FC, ReactNode, useRef } from 'react';

import { cn } from '../../utils';
import { Button } from '../Button';
import { SIDEBAR_CONFIG } from './constants';
import { useSidebarResize } from './hooks';

export type PlayerWorkspaceSidebarPropsBase = {
  children?: ReactNode;
  headerTitle?: ReactNode;
  headerActions?: ReactNode;
  footer?: ReactNode;
  persistentFooter?: ReactNode;
  isCollapsed: boolean;
  width: number;
  onWidthChange: (width: number) => void;
  onToggle: () => void;
  className?: string;
};

type PlayerWorkspaceSidebarProps = PlayerWorkspaceSidebarPropsBase & {
  side: 'left' | 'right';
};

export const PlayerWorkspaceSidebar: FC<PlayerWorkspaceSidebarProps> = ({
  children,
  headerTitle,
  headerActions,
  footer,
  persistentFooter,
  isCollapsed,
  width,
  onWidthChange,
  onToggle,
  side,
  className = '',
}) => {
  const sidebarRef = useRef<HTMLDivElement>(null);
  const { handleMouseDown, isResizingState } = useSidebarResize(
    width,
    onWidthChange,
    side,
    isCollapsed,
  );

  const currentWidth = isCollapsed ? SIDEBAR_CONFIG.COLLAPSED_WIDTH : width;

  return (
    <motion.div
      ref={sidebarRef}
      className={cn(
        'bg-background-secondary relative flex flex-col overflow-hidden md:rounded-2xl md:border md:border-white/[0.07]',
        {
          'p-2.5': !isCollapsed,
          'px-1.5 py-2.5': isCollapsed,
        },
        className,
      )}
      animate={{ width: currentWidth }}
      transition={
        isResizingState
          ? { duration: 0 }
          : {
              type: 'spring',
              stiffness: 300,
              damping: 30,
              mass: 0.8,
            }
      }
    >
      <div
        className={cn('mb-3 flex flex-row items-center gap-2', {
          'justify-between px-1': !isCollapsed,
          'justify-center': isCollapsed,
        })}
      >
        {!isCollapsed && side === 'left' && headerTitle && (
          <div className="min-w-0 flex-1 truncate">{headerTitle}</div>
        )}
        <Button
          data-testid={`sidebar-toggle-${side}`}
          variant="ghost"
          className={cn(
            'text-foreground-secondary hover:bg-background-tertiary hover:text-foreground h-8 w-8 shrink-0 rounded-xl border-0 bg-transparent p-0 shadow-none',
          )}
          size="icon"
          onClick={onToggle}
        >
          {side === 'left' ? <PanelLeft size={16} /> : <PanelRight size={16} />}
        </Button>
        {!isCollapsed && side === 'right' && headerTitle && (
          <div className="min-w-0 flex-1 truncate">{headerTitle}</div>
        )}
        {!isCollapsed && headerActions && (
          <span className="flex shrink-0 items-center justify-end gap-1">
            {headerActions}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col overflow-hidden">
        {children}
        {!isCollapsed && footer && (
          <div className="mt-auto flex justify-center">{footer}</div>
        )}
      </div>

      {persistentFooter && (
        <div className="mt-auto flex flex-col items-center gap-2 py-2">
          {persistentFooter}
        </div>
      )}

      {!isCollapsed && (
        <div
          className={cn(
            'hover:bg-primary/40 absolute top-3 bottom-3 w-1 cursor-col-resize rounded-full transition-colors',
            side === 'left' ? 'right-0' : 'left-0',
          )}
          onMouseDown={handleMouseDown}
        />
      )}
    </motion.div>
  );
};
