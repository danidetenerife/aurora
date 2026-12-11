import { FC } from 'react';

import { useTranslation } from '@aurora/i18n';
import { Button, KeyCombo } from '@aurora/ui';

import { useShortcutsStore } from '../../stores/shortcutsStore';
import { useShortcutRecorder } from './useShortcutRecorder';

type ShortcutRowProps = {
  commandId: string;
  label: string;
  shortcut: string;
  isOverridden: boolean;
};

export const ShortcutRow: FC<ShortcutRowProps> = ({
  commandId,
  label,
  shortcut,
  isOverridden,
}) => {
  const { t } = useTranslation('preferences');
  const resetShortcut = useShortcutsStore((state) => state.resetShortcut);
  const { isRecording, startRecording } = useShortcutRecorder(commandId);

  return (
    <div
      role="row"
      aria-label={label}
      className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-white/[0.03]"
    >
      <span className="text-foreground text-sm font-medium">{label}</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          data-testid="shortcut-keybinding"
          onClick={startRecording}
          className="cursor-pointer rounded-xl px-2 py-1 transition-colors hover:bg-white/[0.06]"
        >
          {isRecording ? (
            <span className="text-primary text-xs font-semibold italic">
              {t('shortcuts.recording')}
            </span>
          ) : (
            <KeyCombo shortcut={shortcut} />
          )}
        </button>
        {isOverridden && (
          <Button
            variant="secondary"
            size="xs"
            onClick={() => resetShortcut(commandId)}
          >
            {t('shortcuts.reset')}
          </Button>
        )}
      </div>
    </div>
  );
};
