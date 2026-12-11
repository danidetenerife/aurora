import { XIcon } from 'lucide-react';
import { FC } from 'react';

import { cn } from '../../utils';
import { Button } from '../Button';
import { useDialogContext } from './context';

type DialogXCloseProps = {
  className?: string;
};

export const DialogXClose: FC<DialogXCloseProps> = ({ className }) => {
  const { onClose } = useDialogContext();

  return (
    <Button
      variant="secondary"
      size="icon-sm"
      onClick={onClose}
      className={cn(
        'text-foreground-secondary hover:text-foreground absolute top-3.5 right-3.5 z-30 rounded-full border-white/[0.08] bg-white/[0.06] hover:bg-white/[0.12]',
        className,
      )}
      aria-label="Close"
      data-testid="dialog-x-close"
    >
      <XIcon size={16} />
    </Button>
  );
};
