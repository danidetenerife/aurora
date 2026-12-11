import { FC } from 'react';

const skeletonPulseClass =
  'aurora-skeleton bg-white/[0.07] motion-safe:animate-pulse';

export const TrackGridSkeleton: FC<{
  count?: number;
  variant?: 'cards' | 'list';
}> = ({ count = 10, variant = 'cards' }) => {
  if (variant === 'list') {
    return (
      <div
        data-testid="dashboard-track-grid-skeleton"
        aria-busy="true"
        className="grid grid-cols-1 gap-3 xl:grid-cols-2"
      >
        {Array.from({ length: count }, (_, index) => (
          <div
            key={`track-skeleton-${index}`}
            className="bg-card/80 flex items-center gap-3 rounded-2xl border border-white/[0.06] p-2.5"
          >
            <div
              className={`${skeletonPulseClass} size-12 shrink-0 rounded-xl`}
            />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className={`${skeletonPulseClass} h-4 w-3/5 rounded-md`} />
              <div className={`${skeletonPulseClass} h-3 w-2/5 rounded-md`} />
            </div>
            <div
              className={`${skeletonPulseClass} size-8 shrink-0 rounded-lg`}
            />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      data-testid="dashboard-track-grid-skeleton"
      aria-busy="true"
      className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={`track-card-skeleton-${index}`}
          className="bg-card/80 flex flex-col gap-3 rounded-2xl border border-white/[0.06] p-3"
        >
          <div
            className={`${skeletonPulseClass} aspect-square w-full rounded-xl`}
          />
          <div className="flex flex-col gap-1.5 px-0.5">
            <div className={`${skeletonPulseClass} h-4 w-4/5 rounded-md`} />
            <div className={`${skeletonPulseClass} h-3 w-3/5 rounded-md`} />
          </div>
        </div>
      ))}
    </div>
  );
};

export const CardsShelfSkeleton: FC<{
  count?: number;
  variant?: 'grid' | 'row';
}> = ({ count = 5 }) => (
  <div
    aria-busy="true"
    className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
  >
    {Array.from({ length: count }, (_, index) => (
      <div
        key={`shelf-skeleton-${index}`}
        className="bg-card/80 flex flex-col gap-3 rounded-2xl border border-white/[0.06] p-3"
      >
        <div
          className={`${skeletonPulseClass} aspect-square w-full rounded-xl`}
        />
        <div className={`${skeletonPulseClass} h-4 w-3/4 rounded-md`} />
        <div className={`${skeletonPulseClass} h-3 w-1/2 rounded-md`} />
      </div>
    ))}
  </div>
);

export const DashboardStartupSkeleton: FC = () => (
  <div
    data-testid="dashboard-loader"
    aria-busy="true"
    className="mx-auto flex w-full max-w-[1440px] flex-col gap-8 pb-12"
  >
    <div className="flex items-center justify-between gap-4">
      <div className={`${skeletonPulseClass} h-10 w-60 rounded-xl`} />
      <div className="hidden gap-2 sm:flex">
        <div className={`${skeletonPulseClass} h-9 w-20 rounded-full`} />
        <div className={`${skeletonPulseClass} h-9 w-24 rounded-full`} />
        <div className={`${skeletonPulseClass} h-9 w-24 rounded-full`} />
      </div>
    </div>
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      <div className={`${skeletonPulseClass} h-64 rounded-3xl xl:col-span-7`} />
      <div className="grid grid-cols-2 gap-3 xl:col-span-5">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={`quick-skeleton-${index}`}
            className="bg-card/80 flex items-center gap-3 rounded-2xl border border-white/[0.06] p-3"
          >
            <div
              className={`${skeletonPulseClass} size-12 shrink-0 rounded-xl`}
            />
            <div className="flex flex-1 flex-col gap-2">
              <div className={`${skeletonPulseClass} h-4 w-3/4 rounded`} />
              <div className={`${skeletonPulseClass} h-3 w-1/2 rounded`} />
            </div>
          </div>
        ))}
      </div>
    </div>
    <TrackGridSkeleton count={5} variant="cards" />
  </div>
);
