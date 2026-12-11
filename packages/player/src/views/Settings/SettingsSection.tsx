import { FC } from 'react';

import type { SettingDefinition } from '@aurora/plugin-sdk';
import { SectionShell } from '@aurora/ui';

import { isCapacitorEnvironment } from '../../services/universalStore';
import { SettingFieldWithHost } from './SettingFieldWithHost';

type SettingsSectionProps = {
  title: string;
  settings: SettingDefinition[];
};

export const SettingsSection: FC<SettingsSectionProps> = ({
  title,
  settings,
}) => {
  if (isCapacitorEnvironment()) {
    return (
      <section className="flex w-full flex-col gap-2.5">
        <h3 className="text-primary px-1 text-xs font-bold tracking-wider uppercase">
          {title}
        </h3>
        <div className="bg-card/85 flex flex-col gap-4 rounded-2xl border border-white/[0.08] p-4 shadow-sm backdrop-blur-xs">
          {settings.map((definition) => (
            <SettingFieldWithHost key={definition.id} definition={definition} />
          ))}
        </div>
      </section>
    );
  }

  if (!title) {
    return (
      <section className="mb-6 flex w-full flex-col">
        <div className="bg-card/80 flex flex-col gap-5 rounded-2xl border border-white/[0.07] p-5">
          {settings.map((definition) => (
            <SettingFieldWithHost key={definition.id} definition={definition} />
          ))}
        </div>
      </section>
    );
  }

  return (
    <SectionShell title={title}>
      <div className="bg-card/80 flex flex-col gap-5 rounded-2xl border border-white/[0.07] p-5">
        {settings.map((definition) => (
          <SettingFieldWithHost key={definition.id} definition={definition} />
        ))}
      </div>
    </SectionShell>
  );
};
