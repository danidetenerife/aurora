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
        <h3 className="text-foreground-secondary px-1 text-xs font-semibold tracking-wider uppercase">
          {title}
        </h3>
        <div className="bg-background-tertiary flex flex-col gap-4 rounded-xl p-4">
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
        <div className="bg-background-tertiary flex flex-col gap-5 rounded-xl p-5">
          {settings.map((definition) => (
            <SettingFieldWithHost key={definition.id} definition={definition} />
          ))}
        </div>
      </section>
    );
  }

  return (
    <SectionShell title={title}>
      <div className="bg-background-tertiary flex flex-col gap-5 rounded-xl p-5">
        {settings.map((definition) => (
          <SettingFieldWithHost key={definition.id} definition={definition} />
        ))}
      </div>
    </SectionShell>
  );
};
