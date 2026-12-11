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
    className={`relative w-full shrink-0 justify-start gap-2.5 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap ${
      isActive
        ? 'text-foreground border border-white/[0.09] bg-gradient-to-r from-[#14d8a3]/18 to-white/[0.05] font-semibold hover:bg-gradient-to-r hover:from-[#14d8a3]/22 hover:to-white/[0.07]'
        : 'text-foreground-secondary hover:text-foreground hover:bg-white/[0.05]'
    }`}
  >
    <span className={`shrink-0 ${isActive ? 'text-primary' : ''}`}>{icon}</span>
    <span className="truncate">{label}</span>
  </Button>
);
