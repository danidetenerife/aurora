import { useEffect, useState } from 'react';

import {
  normalizeArtistKey,
  personalizationEngine,
} from '../services/personalizationEngine';

export type BlacklistState = {
  tracks: string[];
  artists: string[];
};

const EMPTY_BLACKLIST: BlacklistState = {
  tracks: [],
  artists: [],
};

export const isArtistNameBlacklisted = (
  artistName: string,
  blacklistedArtists: string[],
): boolean => {
  if (!artistName || blacklistedArtists.length === 0) {
    return false;
  }
  const lower = artistName.toLowerCase().trim();
  const canonical = normalizeArtistKey(artistName);
  return blacklistedArtists.some((blocked) => {
    const blockedLower = blocked.toLowerCase().trim();
    return (
      blockedLower === lower || normalizeArtistKey(blockedLower) === canonical
    );
  });
};

export const useBlacklist = (): BlacklistState => {
  const [blacklist, setBlacklist] = useState<BlacklistState>(EMPTY_BLACKLIST);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      void Promise.resolve(personalizationEngine.getBlacklist?.()).then(
        (next) => {
          if (active && next) {
            setBlacklist(next);
          }
        },
      );
    };
    refresh();
    const unsubscribe = personalizationEngine.subscribe(() => {
      refresh();
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return blacklist;
};
