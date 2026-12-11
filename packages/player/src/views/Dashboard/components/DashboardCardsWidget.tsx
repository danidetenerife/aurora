import isEmpty from 'lodash-es/isEmpty';
import { ChevronLeft, ChevronRight, Disc3, Play } from 'lucide-react';
import { useMemo, useState } from 'react';

import type { AttributedResult } from '@aurora/plugin-sdk';
import { Button, CardsRow, CardsRowItem, CardsRowLabels } from '@aurora/ui';

import { isCapacitorEnvironment } from '../../../services/universalStore';
import { CardsShelfSkeleton } from './DashboardSkeleton';

type DashboardCardsWidgetProps<T> = {
  results: AttributedResult<T>[] | undefined;
  isLoading: boolean;
  title: string;
  labels: CardsRowLabels;
  mapItem: (item: T, result: AttributedResult<T>) => CardsRowItem;
  'data-testid'?: string;
};

export const DashboardCardsWidget = <T,>({
  results,
  isLoading,
  title,
  labels,
  mapItem,
  'data-testid': testId,
}: DashboardCardsWidgetProps<T>) => {
  const isNewReleases =
    testId?.includes('new-releases') ||
    testId?.includes('release') ||
    title.toLowerCase().includes('lanzamiento') ||
    title.toLowerCase().includes('releases');

  if (isLoading) {
    return (
      <section data-testid={testId} className="flex flex-col gap-4">
        <div className="px-1">
          <h2 className="text-foreground text-xl leading-7 font-semibold tracking-tight select-none sm:text-2xl sm:leading-8">
            {title}
          </h2>
        </div>
        <div data-testid={testId ? `${testId}-loader` : undefined}>
          <CardsShelfSkeleton
            count={isNewReleases ? 6 : 5}
            variant={isNewReleases ? 'grid' : 'row'}
          />
        </div>
      </section>
    );
  }

  if (isEmpty(results)) {
    return null;
  }

  if (isCapacitorEnvironment()) {
    const isArtist =
      testId?.includes('artist') || title.toLowerCase().includes('artista');
    const allItems = results!.flatMap((result) =>
      result.items.map((item) => {
        const mapped = mapItem(item, result);
        return {
          ...mapped,
          subtitle:
            mapped.subtitle ?? (isArtist ? 'Artista' : result.providerName),
        };
      }),
    );

    const isPlaylist =
      testId?.includes('playlist') || title.toLowerCase().includes('lista');
    const isGrid = isPlaylist || isNewReleases;

    return (
      <section data-testid={testId} className="flex flex-col gap-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-foreground text-lg leading-7 font-semibold tracking-tight select-none">
            {title}
          </h2>
          <ChevronRight
            className="text-foreground-secondary size-5 select-none"
            aria-hidden="true"
          />
        </div>

        <div
          className={
            isGrid
              ? 'grid grid-cols-2 gap-3 px-1 pb-4 select-none'
              : 'no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-1 pb-2 select-none'
          }
        >
          {allItems.map((item) => {
            if (isArtist) {
              return (
                <button
                  type="button"
                  key={item.id}
                  data-testid="card"
                  onClick={item.onClick}
                  className="focus-visible:outline-primary flex w-32 flex-none cursor-pointer snap-start flex-col items-center rounded-2xl p-1 text-left transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] select-none focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98]"
                >
                  <div className="border-border bg-card relative aspect-square w-full overflow-hidden rounded-full border">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="size-full object-cover"
                        loading="lazy"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="text-foreground-secondary flex size-full items-center justify-center">
                        <Disc3 className="size-8" aria-hidden="true" />
                      </div>
                    )}
                  </div>
                  <div className="mt-2 w-full text-center">
                    <div
                      data-testid="card-title"
                      className="text-foreground text-sm leading-5 font-semibold break-words"
                    >
                      {item.title}
                    </div>
                    <div className="text-foreground-secondary mt-0.5 text-xs leading-4 break-words">
                      Artista
                    </div>
                  </div>
                </button>
              );
            }

            return (
              <div
                key={item.id}
                data-testid="card"
                className={
                  isGrid
                    ? 'group border-border bg-background-secondary hover:bg-card relative flex w-full flex-col rounded-2xl border p-2 transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] select-none'
                    : 'group border-border bg-background-secondary hover:bg-card relative flex w-40 flex-none snap-start flex-col rounded-2xl border p-2 transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] select-none'
                }
              >
                <button
                  type="button"
                  onClick={item.onClick}
                  className="focus-visible:outline-primary flex w-full cursor-pointer flex-col text-left transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98]"
                >
                  <div className="bg-background-tertiary relative aspect-square w-full overflow-hidden rounded-lg">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="size-full object-cover"
                        loading="lazy"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="text-foreground-secondary flex size-full items-center justify-center">
                        <Disc3 className="size-8" aria-hidden="true" />
                      </div>
                    )}
                    <div className="bg-primary text-primary-foreground absolute right-2 bottom-2 flex size-8 items-center justify-center rounded-full">
                      <Play
                        className="ml-0.5 size-3.5 fill-current"
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  <div className="mt-2.5 w-full px-0.5">
                    <div
                      data-testid="card-title"
                      className="text-foreground line-clamp-2 text-sm leading-5 font-semibold break-words"
                    >
                      {item.title}
                    </div>
                    {item.subtitle && (
                      <div className="text-foreground-secondary mt-0.5 line-clamp-1 text-xs leading-4 break-words">
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                </button>
                {item.action && (
                  <div className="absolute top-3 right-3 z-10">
                    {item.action}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  if (isNewReleases) {
    return (
      <section
        data-testid={testId}
        className="aurora-reveal flex flex-col gap-4"
      >
        {results?.map((result) => (
          <DashboardCardsDesktopNewReleases
            key={result.providerId}
            result={result}
            title={title}
            mapItem={mapItem}
          />
        ))}
      </section>
    );
  }

  return (
    <section data-testid={testId} className="aurora-reveal flex flex-col gap-4">
      {results?.map((result) => (
        <DashboardCardsProviderRow
          key={result.providerId}
          result={result}
          title={title}
          labels={labels}
          mapItem={mapItem}
        />
      ))}
    </section>
  );
};

type DashboardCardsDesktopNewReleasesProps<T> = {
  result: AttributedResult<T>;
  title: string;
  mapItem: (item: T, result: AttributedResult<T>) => CardsRowItem;
};

const DashboardCardsDesktopNewReleases = <T,>({
  result,
  title,
  mapItem,
}: DashboardCardsDesktopNewReleasesProps<T>) => {
  const [page, setPage] = useState(0);
  const items: CardsRowItem[] = useMemo(
    () => result.items.map((item) => mapItem(item, result)),
    [result, mapItem],
  );

  const pageSize = 10;
  const totalPages = Math.ceil(items.length / pageSize);
  const paginatedItems = useMemo(
    () => items.slice(page * pageSize, (page + 1) * pageSize),
    [items, page, pageSize],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-3">
          <h2 className="font-heading text-foreground text-xl leading-7 font-semibold tracking-tight sm:text-2xl sm:leading-8">
            {title}
          </h2>
          {result.providerName && (
            <span
              data-testid="cards-row-badge"
              className="text-foreground-secondary rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-0.5 text-xs leading-4 font-medium"
            >
              {result.providerName}
            </span>
          )}
        </div>

        {totalPages > 1 && (
          <div className="text-foreground-secondary flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-xs font-medium">
            <Button
              variant="text"
              size="icon"
              data-testid="new-releases-prev-page"
              className="text-foreground-secondary hover:text-foreground h-6 w-6 rounded-full disabled:opacity-30"
              disabled={page === 0}
              onClick={() =>
                setPage((previousPage) => Math.max(0, previousPage - 1))
              }
            >
              <ChevronLeft className="size-3.5" />
            </Button>
            <span className="text-foreground min-w-[2.75rem] text-center text-xs tabular-nums">
              {page + 1} / {totalPages}
            </span>
            <Button
              variant="text"
              size="icon"
              data-testid="new-releases-next-page"
              className="text-foreground-secondary hover:text-foreground h-6 w-6 rounded-full disabled:opacity-30"
              disabled={page >= totalPages - 1}
              onClick={() =>
                setPage((previousPage) =>
                  Math.min(totalPages - 1, previousPage + 1),
                )
              }
            >
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 @[520px]:grid-cols-3 @[740px]:grid-cols-4 @[960px]:grid-cols-5">
        {paginatedItems.map((item) => (
          <div
            key={item.id}
            data-testid="card"
            className="group bg-card/85 hover:bg-background-tertiary/90 relative flex flex-col rounded-2xl border border-white/[0.06] p-3 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] select-none hover:-translate-y-0.5 hover:border-white/[0.14] hover:shadow-[0_16px_34px_-14px_rgba(0,0,0,0.75)]"
          >
            <button
              type="button"
              onClick={item.onClick}
              className="focus-visible:outline-primary flex w-full cursor-pointer flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.99]"
            >
              <div className="bg-background-tertiary relative aspect-square w-full overflow-hidden rounded-xl ring-1 ring-white/[0.06]">
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="size-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05]"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="text-foreground-secondary flex size-full items-center justify-center bg-gradient-to-br from-[#1b2232] to-[#111520]">
                    <Disc3 className="size-9 opacity-45" aria-hidden="true" />
                  </div>
                )}
                <div className="bg-primary text-primary-foreground absolute right-2.5 bottom-2.5 flex size-10 translate-y-2 items-center justify-center rounded-full opacity-0 shadow-[0_8px_22px_rgba(20,216,163,0.45)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0 group-hover:opacity-100">
                  <Play
                    className="ml-0.5 size-4 fill-current"
                    aria-hidden="true"
                  />
                </div>
              </div>
              <div className="mt-3 min-w-0 px-0.5">
                <div
                  data-testid="card-title"
                  className="text-foreground line-clamp-2 text-sm leading-snug font-semibold break-normal [overflow-wrap:anywhere] whitespace-normal group-hover:underline"
                >
                  {item.title}
                </div>
                {item.subtitle && (
                  <div className="text-foreground-secondary mt-1 line-clamp-1 text-xs leading-4 break-normal [overflow-wrap:anywhere] whitespace-normal">
                    {item.subtitle}
                  </div>
                )}
              </div>
            </button>
            {item.action && (
              <div className="absolute top-4 right-4 z-10">{item.action}</div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

type DashboardCardsProviderRowProps<T> = {
  result: AttributedResult<T>;
  title: string;
  labels: CardsRowLabels;
  mapItem: (item: T, result: AttributedResult<T>) => CardsRowItem;
};

const DashboardCardsProviderRow = <T,>({
  result,
  title,
  labels,
  mapItem,
}: DashboardCardsProviderRowProps<T>) => {
  const items: CardsRowItem[] = useMemo(
    () => result.items.map((item) => mapItem(item, result)),
    [result, mapItem],
  );

  return (
    <CardsRow
      title={title}
      badge={result.providerName}
      items={items}
      labels={labels}
    />
  );
};
