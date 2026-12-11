import { FC } from 'react';

import { Box, TopList } from '@aurora/ui';
import type { TopListEntry } from '@aurora/ui';

import { formatListeningDuration } from '../utils/format';

type StatsTopListProps = {
  testId: string;
  title: string;
  entries: TopListEntry[];
};

export const StatsTopList: FC<StatsTopListProps> = ({
  testId,
  title,
  entries,
}) => {
  if (!entries.length) {
    return null;
  }

  return (
    <Box
      variant="tertiary"
      className="bg-card/85 min-w-0 flex-col rounded-2xl border border-white/[0.07] p-4"
    >
      <TopList
        data-testid={testId}
        title={title}
        entries={entries}
        formatValue={formatListeningDuration}
      />
    </Box>
  );
};
