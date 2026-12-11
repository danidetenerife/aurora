import { produce } from 'immer';
import debounce from 'lodash-es/debounce';
import partition from 'lodash-es/partition';
import { v4 as uuidv4 } from 'uuid';
import { create } from 'zustand';

import type { Queue, QueueItem, StreamCandidate, Track } from '@aurora/model';
import { stripResolutionState } from '@aurora/model';

import { eventBus } from '../services/eventBus';
import { Logger } from '../services/logger';
import { createUniversalStore } from '../services/universalStore';
import { errorMessage } from '../utils/errorMessage';
import { secondsToMs } from '../utils/time';
import { getSetting } from './settingsStore';
import { useSoundStore } from './soundStore';

const QUEUE_FILE = 'queue.json';
const store = createUniversalStore(QUEUE_FILE);
const playedItemIds = new Set<string>();

export const resetShuffleHistory = (): void => {
  playedItemIds.clear();
};

type QueueStore = Queue & {
  isLoading: boolean;
  isReady: boolean;
  loadFromDisk: () => Promise<void>;
  addToQueue: (tracks: Track[]) => void;
  playTracks: (tracks: Track[], startIndex?: number) => void;
  addNext: (tracks: Track[]) => void;
  addAt: (tracks: Track[], index: number) => void;
  removeByIds: (ids: string[]) => void;
  removeByIndices: (indices: number[]) => void;
  dislikeTrack: (track: Track) => void;
  removeTracksByArtist: (artistName: string) => void;
  clearQueue: () => void;
  reorder: (fromIndex: number, toIndex: number) => void;
  updateItemState: (id: string, updates: Partial<QueueItem>) => void;
  updateCandidate: (itemId: string, candidate: StreamCandidate) => void;
  removeCandidate: (itemId: string, candidateId: string) => void;
  selectCandidate: (itemId: string, candidateId: string) => void;
  goToNext: (options?: { isNaturalFinish?: boolean } | unknown) => void;
  goToPrevious: () => void;
  goToIndex: (index: number) => void;
  goToId: (id: string) => void;
  getCurrentItem: () => QueueItem | undefined;
  getItemById: (id: string) => QueueItem | undefined;
  getRemainingUnplayedCount: () => number;
};

const createQueueItem = (track: Track): QueueItem => ({
  id: uuidv4(),
  track: stripResolutionState(track),
  status: 'idle',
  addedAtIso: new Date().toISOString(),
});

const normalizeQueueText = (value: string | undefined): string =>
  (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(
      /\s*[([](?:official|lyric|audio|video|remaster|live|en\s+directo|en\s+vivo|hd|4k|hq|version|edit|mix|feat|ft|with|prod)[^)\]]*[)\]]/gi,
      '',
    )
    .replace(
      /\s+-\s+(?:remaster|live|en\s+directo|en\s+vivo|mono|stereo|single|radio\s+edit|version|acoustic|acustico|instrumental|bonus\s+track|deluxe).*$/i,
      '',
    )
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const isMatchingQueueTrack = (candidate: Track, target: Track): boolean => {
  const candidateTitle = normalizeQueueText(candidate.title);
  const targetTitle = normalizeQueueText(target.title);
  const candidateArtist = normalizeQueueText(candidate.artists?.[0]?.name);
  const targetArtist = normalizeQueueText(target.artists?.[0]?.name);

  if (
    candidateTitle &&
    targetTitle &&
    candidateTitle === targetTitle &&
    candidateArtist === targetArtist
  ) {
    return true;
  }

  const candidateId = candidate.source?.id?.trim();
  const targetId = target.source?.id?.trim();
  if (candidateId && targetId && candidateId === targetId) {
    if (!candidateTitle || !targetTitle || candidateTitle === targetTitle) {
      return true;
    }
  }

  return false;
};

const getDirectionalIndex = (
  state: Pick<QueueStore, 'items' | 'currentIndex'>,
  direction: 'forward' | 'backward',
): number => {
  const { items, currentIndex } = state;
  const shuffleEnabled =
    (getSetting('core.playback.shuffle') as boolean) ?? false;
  const repeatMode = (getSetting('core.playback.repeat') as string) ?? 'off';

  if (items.length === 0) {
    return currentIndex;
  }

  if (shuffleEnabled) {
    return getShuffledIndex(items, currentIndex);
  }

  if (direction === 'forward') {
    if (currentIndex < items.length - 1) {
      return currentIndex + 1;
    }
    return repeatMode === 'all' ? 0 : currentIndex;
  }

  if (currentIndex > 0) {
    return currentIndex - 1;
  }

  return repeatMode === 'all' ? items.length - 1 : currentIndex;
};

const getShuffledIndex = (items: QueueItem[], currentIndex: number): number => {
  if (items.length <= 1) {
    return currentIndex;
  }

  const currentItem = items[currentIndex];
  if (currentItem) {
    playedItemIds.add(currentItem.id);
  }

  let availableIndices = items
    .map((item, index) => ({ item, index }))
    .filter(
      ({ item, index }) =>
        index !== currentIndex && !playedItemIds.has(item.id),
    )
    .map(({ index }) => index);

  if (availableIndices.length === 0) {
    playedItemIds.clear();
    if (currentItem) {
      playedItemIds.add(currentItem.id);
    }
    availableIndices = items
      .map((_, index) => index)
      .filter((index) => index !== currentIndex);
  }

  const currentArtist = normalizeQueueText(
    currentItem?.track.artists?.[0]?.name,
  );
  const differentArtistIndices = currentArtist
    ? availableIndices.filter(
        (index) =>
          normalizeQueueText(items[index]?.track.artists?.[0]?.name) !==
          currentArtist,
      )
    : availableIndices;
  const candidatePool =
    differentArtistIndices.length > 0
      ? differentArtistIndices
      : availableIndices;

  const picked =
    candidatePool[Math.floor(Math.random() * candidatePool.length)];
  return picked ?? currentIndex;
};

const emitSkip = (): void => {
  eventBus.emit('playbackSkipped', {
    positionMs: secondsToMs(useSoundStore.getState().seek),
  });
};

const saveToDisk = async (): Promise<void> => {
  try {
    const state = useQueueStore.getState();
    await store.set('queue.items', state.items);
    await store.set('queue.currentIndex', state.currentIndex);
    await store.save();
  } catch (error) {
    Logger.queue.error(`Failed to save queue: ${errorMessage(error)}`);
  }
};

const SAVE_DEBOUNCE_MS = process.env.NODE_ENV === 'test' ? 0 : 2000;

const debouncedSaveToDisk = debounce(
  () => {
    void saveToDisk();
  },
  SAVE_DEBOUNCE_MS,
  { leading: false, trailing: true },
);

const withPersistence = <T extends unknown[]>(
  fn: (...args: T) => void,
): ((...args: T) => void) => {
  return (...args: T) => {
    fn(...args);
    debouncedSaveToDisk();
  };
};

export const useQueueStore = create<QueueStore>((set, get) => ({
  items: [],
  currentIndex: 0,
  isReady: false,
  isLoading: false,

  loadFromDisk: async () => {
    set({ isLoading: true });
    const items = (await store.get<QueueItem[]>('queue.items')) ?? [];
    const currentIndex = (await store.get<number>('queue.currentIndex')) ?? 0;

    const sanitizedIndex =
      currentIndex >= 0 && currentIndex < items.length ? currentIndex : 0;

    const resetItems = items.map((item) => ({
      ...item,
      status: 'idle' as const,
      error: undefined,
    }));

    set({
      items: resetItems,
      currentIndex: sanitizedIndex,
      isReady: true,
      isLoading: false,
    });

    Logger.queue.info(`Loaded ${resetItems.length} items from disk`);
  },

  addToQueue: withPersistence((tracks: Track[]) => {
    set(
      produce((state: QueueStore) => {
        const newItems = tracks.map(createQueueItem);
        state.items.push(...newItems);
      }),
    );
    Logger.queue.debug(`Added ${tracks.length} tracks to queue`);
  }),

  playTracks: withPersistence((tracks: Track[], startIndex = 0) => {
    const sanitizedIndex =
      startIndex >= 0 && startIndex < tracks.length ? startIndex : 0;
    const currentTrack = get().getCurrentItem()?.track;
    const nextTrack = tracks[sanitizedIndex];
    if (
      currentTrack &&
      useSoundStore.getState().status === 'playing' &&
      currentTrack.source?.id !== nextTrack?.source?.id
    ) {
      emitSkip();
    }
    const newItems = tracks.map(createQueueItem);
    playedItemIds.clear();
    useSoundStore.getState().stop();
    set({
      items: newItems,
      currentIndex: sanitizedIndex,
    });
    Logger.queue.debug(
      `Playing ${tracks.length} tracks starting at index ${sanitizedIndex}`,
    );
  }),

  addNext: (tracks: Track[]) => {
    const { currentIndex } = get();
    get().addAt(tracks, currentIndex + 1);
  },

  addAt: withPersistence((tracks: Track[], index: number) => {
    set(
      produce((state: QueueStore) => {
        const newItems = tracks.map(createQueueItem);
        state.items.splice(index, 0, ...newItems);
        if (index <= state.currentIndex) {
          state.currentIndex += newItems.length;
        }
      }),
    );
  }),

  removeByIds: withPersistence((ids: string[]) => {
    const currentItem = get().getCurrentItem();
    const currentItemRemoved = currentItem && ids.includes(currentItem.id);

    set(
      produce((state: QueueStore) => {
        const idsSet = new Set(ids);
        const removedBeforeCurrent = state.items
          .slice(0, state.currentIndex)
          .filter((item) => idsSet.has(item.id)).length;

        state.items = state.items.filter((item) => !idsSet.has(item.id));
        state.currentIndex = Math.max(
          0,
          state.currentIndex - removedBeforeCurrent,
        );

        if (state.currentIndex >= state.items.length) {
          state.currentIndex = Math.max(0, state.items.length - 1);
        }
      }),
    );

    if (currentItemRemoved || get().items.length === 0) {
      useSoundStore.getState().stop();
    }
  }),

  removeByIndices: withPersistence((indices: number[]) => {
    const currentIndex = get().currentIndex;
    const currentIndexRemoved = indices.includes(currentIndex);

    set(
      produce((state: QueueStore) => {
        const indicesSet = new Set(indices);
        const removedBeforeCurrent = indices.filter(
          (idx) => idx < state.currentIndex,
        ).length;

        state.items = state.items.filter((_, idx) => !indicesSet.has(idx));
        state.currentIndex = Math.max(
          0,
          state.currentIndex - removedBeforeCurrent,
        );

        if (state.currentIndex >= state.items.length) {
          state.currentIndex = Math.max(0, state.items.length - 1);
        }
      }),
    );

    if (currentIndexRemoved || get().items.length === 0) {
      useSoundStore.getState().stop();
    }
  }),

  dislikeTrack: withPersistence((track: Track) => {
    const state = get();
    const matchingIndices: number[] = [];
    state.items.forEach((item, index) => {
      if (isMatchingQueueTrack(item.track, track)) {
        matchingIndices.push(index);
      }
    });

    if (matchingIndices.length === 0) {
      return;
    }

    const currentDisliked = matchingIndices.includes(state.currentIndex);
    if (currentDisliked) {
      emitSkip();
      useSoundStore.getState().stop();
    }

    const repeatMode = (getSetting('core.playback.repeat') as string) ?? 'off';
    const shuffleEnabled =
      (getSetting('core.playback.shuffle') as boolean) ?? false;

    set(
      produce((draft: QueueStore) => {
        const indicesSet = new Set(matchingIndices);
        const removedBeforeCurrent = matchingIndices.filter(
          (idx) => idx < draft.currentIndex,
        ).length;

        draft.items = draft.items.filter((_, idx) => !indicesSet.has(idx));

        if (draft.items.length === 0) {
          draft.currentIndex = 0;
          return;
        }

        if (currentDisliked && shuffleEnabled && draft.items.length > 1) {
          draft.currentIndex = Math.floor(Math.random() * draft.items.length);
          return;
        }

        const adjustedIndex = Math.max(
          0,
          draft.currentIndex - removedBeforeCurrent,
        );
        if (adjustedIndex >= draft.items.length) {
          draft.currentIndex =
            currentDisliked && repeatMode === 'all'
              ? 0
              : Math.max(0, draft.items.length - 1);
        } else {
          draft.currentIndex = adjustedIndex;
        }
      }),
    );
  }),

  removeTracksByArtist: withPersistence((artistName: string) => {
    const normalizedTarget = normalizeQueueText(artistName);
    if (!normalizedTarget) {
      return;
    }
    const state = get();
    const matchingIndices: number[] = [];
    state.items.forEach((item, index) => {
      const hasArtist = (item.track.artists ?? []).some(
        (artistEntry) =>
          normalizeQueueText(artistEntry.name) === normalizedTarget,
      );
      if (hasArtist) {
        matchingIndices.push(index);
      }
    });

    if (matchingIndices.length === 0) {
      return;
    }

    const currentDisliked = matchingIndices.includes(state.currentIndex);
    if (currentDisliked) {
      emitSkip();
      useSoundStore.getState().stop();
    }

    const repeatMode = (getSetting('core.playback.repeat') as string) ?? 'off';
    const shuffleEnabled =
      (getSetting('core.playback.shuffle') as boolean) ?? false;

    set(
      produce((draft: QueueStore) => {
        const indicesSet = new Set(matchingIndices);
        const removedBeforeCurrent = matchingIndices.filter(
          (idx) => idx < draft.currentIndex,
        ).length;

        draft.items = draft.items.filter((_, idx) => !indicesSet.has(idx));

        if (draft.items.length === 0) {
          draft.currentIndex = 0;
          return;
        }

        if (currentDisliked && shuffleEnabled && draft.items.length > 1) {
          draft.currentIndex = Math.floor(Math.random() * draft.items.length);
          return;
        }

        const adjustedIndex = Math.max(
          0,
          draft.currentIndex - removedBeforeCurrent,
        );
        if (adjustedIndex >= draft.items.length) {
          draft.currentIndex =
            currentDisliked && repeatMode === 'all'
              ? 0
              : Math.max(0, draft.items.length - 1);
        } else {
          draft.currentIndex = adjustedIndex;
        }
      }),
    );
  }),

  clearQueue: withPersistence(() => {
    const itemCount = get().items.length;
    playedItemIds.clear();
    set({ items: [], currentIndex: 0 });
    useSoundStore.getState().stop();
    Logger.queue.info(`Cleared queue (${itemCount} items removed)`);
  }),

  reorder: withPersistence((fromIndex: number, toIndex: number) => {
    set(
      produce((state: QueueStore) => {
        const [movedItem] = state.items.splice(fromIndex, 1);
        state.items.splice(toIndex, 0, movedItem);

        if (state.currentIndex === fromIndex) {
          state.currentIndex = toIndex;
        } else if (
          fromIndex < state.currentIndex &&
          toIndex >= state.currentIndex
        ) {
          state.currentIndex -= 1;
        } else if (
          fromIndex > state.currentIndex &&
          toIndex <= state.currentIndex
        ) {
          state.currentIndex += 1;
        }
      }),
    );
  }),

  updateItemState: withPersistence(
    (id: string, updates: Partial<QueueItem>) => {
      set(
        produce((state: QueueStore) => {
          const item = state.items.find((item) => item.id === id);
          if (item) {
            Object.assign(item, updates);
          }
        }),
      );
    },
  ),

  updateCandidate: (itemId: string, candidate: StreamCandidate) => {
    const item = get().getItemById(itemId);
    if (!item) {
      return;
    }
    const { track } = item;
    get().updateItemState(itemId, {
      track: {
        ...track,
        streamCandidates: track.streamCandidates?.map((current) => {
          if (current.id === candidate.id) {
            return candidate;
          }
          return current;
        }),
      },
    });
  },

  removeCandidate: (itemId: string, candidateId: string) => {
    const item = get().getItemById(itemId);
    if (!item) {
      return;
    }
    const { track } = item;
    get().updateItemState(itemId, {
      track: {
        ...track,
        streamCandidates: track.streamCandidates?.filter(
          (current) => current.id !== candidateId,
        ),
      },
    });
  },

  selectCandidate: (itemId: string, candidateId: string) => {
    const item = get().getItemById(itemId);
    if (!item) {
      return;
    }
    const { track } = item;
    const [selected, rest] = partition(
      track.streamCandidates ?? [],
      (candidate) => candidate.id === candidateId,
    );
    const retried = selected.map((candidate) => ({
      ...candidate,
      failed: false,
    }));
    get().updateItemState(itemId, {
      track: { ...track, streamCandidates: [...retried, ...rest] },
      status: 'idle',
    });
  },

  goToNext: withPersistence(
    (options?: { isNaturalFinish?: boolean } | unknown) => {
      const state = get();
      const nextIndex = getDirectionalIndex(state, 'forward');
      const isNaturalFinish =
        typeof options === 'object' &&
        options !== null &&
        'isNaturalFinish' in options &&
        Boolean((options as { isNaturalFinish?: boolean }).isNaturalFinish);
      if (nextIndex !== state.currentIndex) {
        if (!isNaturalFinish) {
          emitSkip();
        }
        useSoundStore.getState().stop();
        set({ currentIndex: nextIndex });
        Logger.queue.debug(`Moved to next track (index ${nextIndex})`);
      } else {
        useSoundStore.getState().stop();
        Logger.queue.debug('Reached end of queue, stopping playback');
      }
    },
  ),

  goToPrevious: withPersistence(() => {
    const state = get();
    const previousIndex = getDirectionalIndex(state, 'backward');
    if (previousIndex !== state.currentIndex) {
      emitSkip();
      useSoundStore.getState().stop();
      set({ currentIndex: previousIndex });
      Logger.queue.debug(`Moved to previous track (index ${previousIndex})`);
    }
  }),

  goToIndex: withPersistence((index: number) => {
    const { items, currentIndex } = get();
    if (index >= 0 && index < items.length && index !== currentIndex) {
      emitSkip();
      useSoundStore.getState().stop();
      set({ currentIndex: index });
    }
  }),

  goToId: withPersistence((id: string) => {
    const { items, currentIndex } = get();
    const index = items.findIndex((item) => item.id === id);
    if (index !== -1 && index !== currentIndex) {
      emitSkip();
      useSoundStore.getState().stop();
      set({ currentIndex: index });
    }
  }),

  getCurrentItem: () => {
    const { items, currentIndex } = get();
    return items[currentIndex];
  },

  getItemById: (id: string) => {
    return get().items.find((item) => item.id === id);
  },

  getRemainingUnplayedCount: () => {
    const { items, currentIndex } = get();
    if (items.length <= 1) {
      return 0;
    }
    const currentId = items[currentIndex]?.id;
    return items.filter(
      (item, index) =>
        index !== currentIndex &&
        item.id !== currentId &&
        !playedItemIds.has(item.id),
    ).length;
  },
}));

export const initializeQueueStore = async (): Promise<void> => {
  await useQueueStore.getState().loadFromDisk();
};
