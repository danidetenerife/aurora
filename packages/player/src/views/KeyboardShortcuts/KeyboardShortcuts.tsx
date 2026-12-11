import { FC } from 'react';

import { useTranslation } from '@aurora/i18n';
import { Button, ViewShell } from '@aurora/ui';

import {
  getCommandsBySection,
  SHORTCUT_SECTIONS,
} from '../../shortcuts/commands';
import { useShortcutsStore } from '../../stores/shortcutsStore';
import { ShortcutRow } from './ShortcutRow';

export const KeyboardShortcuts: FC = () => {
  const { t } = useTranslation('preferences');
  const overrides = useShortcutsStore((state) => state.overrides);
  const resetAll = useShortcutsStore((state) => state.resetAll);

  return (
    <ViewShell
      title={t('shortcuts.title')}
      classes={{ scrollableArea: 'px-4 md:px-6' }}
    >
      <div className="w-full max-w-2xl space-y-6 pb-8">
        {SHORTCUT_SECTIONS.map((section) => (
          <div
            key={section}
            data-testid={`shortcut-section-${section}`}
            className="flex flex-col gap-2.5"
          >
            <h2 className="font-heading text-foreground px-1 text-base font-bold tracking-tight">
              {t(`shortcuts.sections.${section}`)}
            </h2>
            <div className="bg-card/85 divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07]">
              {getCommandsBySection(section).map((command) => {
                const effective =
                  overrides[command.id] ?? command.defaultShortcut;
                const isOverridden = command.id in overrides;

                return (
                  <ShortcutRow
                    key={command.id}
                    commandId={command.id}
                    label={t(`shortcuts.commands.${command.id}`)}
                    shortcut={effective}
                    isOverridden={isOverridden}
                  />
                );
              })}
            </div>
          </div>
        ))}
        {Object.keys(overrides).length > 0 && (
          <div className="flex items-center justify-center pt-2">
            <Button variant="secondary" onClick={resetAll}>
              {t('shortcuts.resetAll')}
            </Button>
          </div>
        )}
      </div>
    </ViewShell>
  );
};
