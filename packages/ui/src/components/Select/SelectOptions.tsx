import { ListboxOptions } from '@headlessui/react';
import { FC, PropsWithChildren } from 'react';

import { cn } from '../../utils';
import { useSelectContext } from './context';

type SelectOptionsProps = {
  className?: string;
};

export const SelectOptions: FC<PropsWithChildren<SelectOptionsProps>> = ({
  children,
  className,
}) => {
  const {
    ids: { listboxId, labelId },
  } = useSelectContext();

  return (
    <ListboxOptions
      as="ul"
      id={listboxId}
      aria-labelledby={labelId}
      anchor={{ to: 'bottom', gap: 8 }}
      portal
      transition
      className={cn(
        'z-50 min-w-(--button-width) rounded-2xl border border-white/[0.1] bg-[#131825]/98 p-1.5 shadow-[0_18px_42px_rgba(0,0,0,0.65)] backdrop-blur-xl transition duration-150 ease-out outline-none data-closed:scale-98 data-closed:opacity-0',
        className,
      )}
    >
      {children}
    </ListboxOptions>
  );
};
