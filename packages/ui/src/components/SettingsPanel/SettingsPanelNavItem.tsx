import { FC, ReactNode } from 'react';

import { Button } from '../Button';

type SettingsPanelNavItemProps = {
  id: string;
  label: string;
  icon: ReactNode;
  isActive: boolean;
  onClick: () => void;
};

export const SettingsPanelNavItem: FC<SettingsPanelNavItemProps> = ({
  id,
  label,
  icon,
  isActive,
  onClick,
}) => (
  <Button
    data-testid={`settings-tab-${id}`}
    onClick={onClick}
    variant="text"
    size="default"
    className={`relative w-full shrink-0 justify-start gap-2.5 rounded-lg px-3.5 text-sm font-medium whitespace-nowrap ${
      isActive
        ? 'text-foreground bg-background-input hover:bg-border-input font-semibold'
        : 'text-foreground-secondary hover:text-foreground hover:bg-background-tertiary'
    }`}
  >
    <span className={`shrink-0 ${isActive ? 'text-primary' : ''}`}>{icon}</span>
    <span className="truncate">{label}</span>
  </Button>
);
