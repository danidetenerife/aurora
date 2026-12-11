import type { Track } from '@aurora/model';

import { useFavoritesStore } from '../stores/favoritesStore';
import { usePlaylistStore } from '../stores/playlistStore';
import { useQueueStore } from '../stores/queueStore';
import { useSoundStore } from '../stores/soundStore';
import { eventBus } from './eventBus';
import {
  mergeListenRecords,
  type UserListenRecord,
} from './listeningProfile.mjs';
import { Logger } from './logger';
import { metadataHost } from './metadataHost';
import { createUniversalStore, type UniversalStore } from './universalStore';

export type { UserListenRecord } from './listeningProfile.mjs';

const SKIP_THRESHOLD_MS = 30_000;
const IMMEDIATE_SKIP_THRESHOLD_MS = 8_000;
const COMPLETION_RATIO_THRESHOLD = 0.8;
const CHECKPOINT_MS = 60_000;
const DEFAULT_DURATION_MS = 180_000;
const MILLISECONDS_PER_SECOND = 1000;
const MILLISECONDS_PER_DAY = 86_400_000;
const RECENCY_HALF_LIFE_DAYS = 21;
const SHORT_TERM_HALF_LIFE_DAYS = 2;
const REPLAY_WINDOW_DAYS = 1;
const SHORT_COOLDOWN_MS = 4 * 60 * 60 * 1000;
const MEDIUM_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const COOLDOWN_WINDOW_MS = 72 * 60 * 60 * 1000;
const METADATA_RESOLVE_TIMEOUT_MS = 3_000;
const FAILED_METADATA_TTL_MS = 10 * 60 * 1000;
const MAX_REMOTE_ARTIST_RESOLUTIONS = 4;
const LISTEN_SCORE_MULTIPLIER = 8.0;
const COLLABORATOR_AFFINITY_WEIGHT = 0.65;
const COLLABORATION_SYNERGY_MULTIPLIER = 1.28;
const DAYPART_RESONANCE_MULTIPLIER = 1.12;
const SESSION_MOMENTUM_MULTIPLIER = 1.18;
const SESSION_SKIP_DECAY_BASE = 0.45;
const OVER_COMPLETION_THRESHOLD = 1.05;
const MAX_OVER_COMPLETION_BONUS = 1.35;

export type Daypart = 'morning' | 'afternoon' | 'evening' | 'night';

export type ArtistScore = {
  name: string;
  score: number;
  spotifyUri?: string;
  genres?: string[];
};

export type GenreScore = {
  genre: string;
  score: number;
};

type ListeningSession = {
  track: Track;
  listenedMs: number;
  savedMs: number;
  countedPlay: boolean;
  position: number;
};

export const normalizeArtistKey = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

export const cleanTrackTitle = (rawTitle: string): string =>
  rawTitle
    .toLowerCase()
    .replace(
      /\s*[([](?:official\s*(?:music\s*)?(?:video|audio|lyric\s*video|visualizer)|lyric\s*video|visualizer|audio|v[ií]deo\s*oficial|videoclip(?:\s*oficial)?|clip\s*oficial|performance\s*video|m\/v|mv|hd|hq|4k|remaster(?:ed)?(?:\s*\d{4})?|nueva\s+mezcla(?:\s*\d{4})?|en\s+directo|en\s+vivo|ac[uú]stico|live(?:\s*at\s*[^)\]]*)?)[)\]]/gi,
      '',
    )
    .replace(
      /\s*[-|]\s*(?:official\s*(?:music\s*)?(?:video|audio|lyric\s*video|visualizer)|v[ií]deo\s*oficial|videoclip(?:\s*oficial)?|performance\s*video|remaster(?:ed)?(?:\s*\d{4})?|nueva\s+mezcla(?:\s*\d{4})?|en\s+directo|en\s+vivo|ac[uú]stico)\b.*$/gi,
      '',
    )
    .replace(/\s*[([]?(?:feat\.?|ft\.?)\s+[^)\]]+[)\]]?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

export const normalizeTrackSignature = (track: {
  title?: string;
  artists?: Array<{ name?: string }>;
}): string => {
  const primaryArtist = normalizeArtistKey(track.artists?.[0]?.name ?? '');
  const normalizedTitle = cleanTrackTitle(track.title ?? '');
  return normalizedTitle ? `${primaryArtist}::${normalizedTitle}` : '';
};

export const getTrackBlacklistKeys = (track: {
  title?: string;
  artists?: Array<{ name?: string }>;
  source?: { id?: string };
}): string[] => {
  const keys: string[] = [];
  const sourceId = track.source?.id?.trim();
  if (sourceId) {
    keys.push(sourceId);
  }
  const primaryArtist = track.artists?.[0]?.name?.trim();
  const title = track.title?.trim();
  if (primaryArtist && title) {
    keys.push(`${primaryArtist}-${title}`);
    keys.push(`${primaryArtist.toLowerCase()}-${title.toLowerCase()}`);
  }
  const signature = normalizeTrackSignature(track);
  if (signature) {
    keys.push(signature);
  }
  return Array.from(new Set(keys.filter(Boolean)));
};

export const isTrackBlacklistedByList = (
  track: {
    title?: string;
    artists?: Array<{ name?: string }>;
    source?: { id?: string };
  },
  blacklist: { tracks: string[]; artists: string[] },
): boolean => {
  const trackSet = new Set(
    blacklist.tracks.flatMap((entry) => [entry, entry.toLowerCase().trim()]),
  );
  const candidateKeys = getTrackBlacklistKeys(track);
  if (
    candidateKeys.some(
      (key) => trackSet.has(key) || trackSet.has(key.toLowerCase()),
    )
  ) {
    return true;
  }

  const normalizedArtistBlacklist = new Set(
    blacklist.artists.flatMap((artistItem) => [
      artistItem.toLowerCase().trim(),
      normalizeArtistKey(artistItem),
    ]),
  );

  return (track.artists ?? []).some((artistEntry) => {
    const rawName = artistEntry.name ?? '';
    return (
      normalizedArtistBlacklist.has(rawName.toLowerCase().trim()) ||
      normalizedArtistBlacklist.has(normalizeArtistKey(rawName))
    );
  });
};

const SPAM_OR_AMATEUR_ARTIST_REGEX =
  /\b(?:billboard|top\s*\d+|top\s+hits|best\s+music\s+hits|popular\s+songs|party\s+hits|chart\s+hits|workout\s+hits|tiktok\s+hits|viral\s+hits|karaoke|tribute|tributo|cover|covers|lullaby|ringtone|backing\s+track|in\s+the\s+style|made\s+famous|hit\s+crew|hit\s+nation|sound\s+alike|various\s+artists)\b/i;

const AMATEUR_OR_COVER_TITLE_REGEX =
  /\b(?:cover|covered\s+by|cover\s+by|karaoke|tribute|tributo|parody|parodia|8[\s-]*bit|nightcore|sped\s+up|slowed|reverb|bass\s+boosted|backing\s+track|piano\s+version|guitar\s+version|instrumental\s+version|version\s+acustica|mi\s+version|homenaje|imitacion|casero|ensayo|ringtone|lullaby\s+rendition|in\s+the\s+style\s+of|originally\s+performed\s+by|made\s+famous\s+by|spanglish|salsa\s+version|cumbia\s+version|bachata\s+version|reggae\s+version|type\s+beat)\b/i;

const SPAM_COMPILATION_ALBUM_REGEX =
  /\b(?:playlist\s*20\d\d|remix\s+compilation|party\s+hits|costume\s+halloween|karaoke|tribute|cover\s+versions?|in\s+the\s+style\s+of|made\s+famous\s+by|lullaby\s+renditions?|top\s+\d+\s+global\s+top\s+hits)\b/i;

export const isSpamOrAmateurArtistName = (name: string): boolean => {
  const normalized = normalizeArtistKey(name);
  if (!normalized) {
    return false;
  }
  return (
    SPAM_OR_AMATEUR_ARTIST_REGEX.test(normalized) ||
    /\bacoustic$/.test(normalized)
  );
};

export const isAmateurOrCoverTrack = (track: {
  title?: string;
  artists?: Array<{ name?: string }>;
  album?: { title?: string };
}): boolean => {
  const normalizedTitle = normalizeArtistKey(track.title ?? '');
  if (normalizedTitle && AMATEUR_OR_COVER_TITLE_REGEX.test(normalizedTitle)) {
    return true;
  }
  const normalizedAlbum = normalizeArtistKey(track.album?.title ?? '');
  if (normalizedAlbum && SPAM_COMPILATION_ALBUM_REGEX.test(normalizedAlbum)) {
    return true;
  }
  for (const artistEntry of track.artists ?? []) {
    if (artistEntry.name && isSpamOrAmateurArtistName(artistEntry.name)) {
      return true;
    }
  }
  return false;
};

const getDaypart = (timestampMs: number): Daypart => {
  const hour = new Date(timestampMs).getHours();
  if (hour >= 5 && hour < 12) {
    return 'morning';
  }
  if (hour >= 12 && hour < 18) {
    return 'afternoon';
  }
  if (hour >= 18 && hour < 23) {
    return 'evening';
  }
  return 'night';
};

const exponentialDecay = (daysAgo: number): number =>
  Math.exp((-Math.LN2 * daysAgo) / RECENCY_HALF_LIFE_DAYS);

const shortTermDecay = (daysAgo: number): number =>
  Math.exp((-Math.LN2 * daysAgo) / SHORT_TERM_HALF_LIFE_DAYS);

const dualHorizonRecency = (daysAgo: number): number =>
  exponentialDecay(daysAgo) * 0.75 + shortTermDecay(daysAgo) * 0.25;

const completionRate = (record: UserListenRecord): number => {
  const durationMs = record.durationMs;
  const playCount = record.playCount;
  const totalListenMs = record.totalListenMs;

  if (
    !Number.isFinite(durationMs) ||
    !Number.isFinite(playCount) ||
    !Number.isFinite(totalListenMs) ||
    durationMs <= 0 ||
    playCount <= 0
  ) {
    return 0;
  }
  const ratio = totalListenMs / (playCount * durationMs);
  return Math.max(0, Math.min(1, ratio));
};

const overCompletionMultiplier = (record: UserListenRecord): number => {
  if (
    !Number.isFinite(record.durationMs) ||
    !Number.isFinite(record.playCount) ||
    !Number.isFinite(record.totalListenMs) ||
    record.durationMs <= 0 ||
    record.playCount <= 0
  ) {
    return 1.0;
  }
  const rawRatio =
    record.totalListenMs / (record.playCount * record.durationMs);
  if (rawRatio <= OVER_COMPLETION_THRESHOLD) {
    return 1.0;
  }
  return Math.min(MAX_OVER_COMPLETION_BONUS, 1 + (rawRatio - 1) * 0.5);
};

const loyaltyBonus = (record: UserListenRecord): number => {
  if (
    !record.firstPlayedAt ||
    !Number.isFinite(record.firstPlayedAt) ||
    record.firstPlayedAt <= 0
  ) {
    return 0;
  }
  const days = Math.max(
    0,
    (Date.now() - record.firstPlayedAt) / MILLISECONDS_PER_DAY,
  );
  return Math.min(3.0, Math.log2(1 + days));
};

const getDeterministicJitter = (trackId: string, seed: number = 0): number => {
  const rotationSalt =
    seed > 0 ? seed : Math.floor(Date.now() / (1000 * 60 * 5));
  let hash = 0;
  const identifier = `${trackId}:${rotationSalt}`;
  for (let index = 0; index < identifier.length; index++) {
    hash = (hash << 5) - hash + identifier.charCodeAt(index);
    hash |= 0;
  }
  return 0.75 + ((Math.abs(hash) % 1000) / 1000) * 0.5;
};

const KNOWN_BIO_GENRES = [
  'reggaeton',
  'latin trap',
  'urbano',
  'latin pop',
  'corridos tumbados',
  'regional mexicano',
  'salsa',
  'bachata',
  'merengue',
  'cumbia',
  'flamenco',
  'indie rock',
  'alternative rock',
  'classic rock',
  'hard rock',
  'heavy metal',
  'pop rock',
  'synthpop',
  'electropop',
  'indie pop',
  'dream pop',
  'hip hop',
  'rap',
  'trap',
  'r&b',
  'soul',
  'funk',
  'jazz',
  'blues',
  'electronic',
  'house',
  'techno',
  'trance',
  'drum and bass',
  'dubstep',
  'ambient',
  'lo-fi',
  'country',
  'folk',
  'punk',
  'grunge',
  'metal',
  'classical',
  'soundtrack',
  'k-pop',
  'j-pop',
  'afrobeats',
  'reggae',
  'dancehall',
  'disco',
  'rock',
  'pop',
  'indie',
];

const extractGenresFromBio = (bioText?: string): string[] => {
  if (!bioText || typeof bioText !== 'string') {
    return [];
  }
  const normalized = bioText.toLowerCase();
  const matched: string[] = [];
  for (const genre of KNOWN_BIO_GENRES) {
    const escaped = genre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(normalized)) {
      matched.push(genre);
      if (matched.length >= 4) {
        break;
      }
    }
  }
  return matched;
};

const isValidArtistSourceId = (
  source: { provider?: string; id?: string } | undefined,
  parentItemId?: string,
  artistName?: string,
): boolean => {
  const id = source?.id?.trim();
  if (!id) {
    return false;
  }
  if (parentItemId && id === parentItemId.trim()) {
    return false;
  }
  if (artistName && normalizeArtistKey(id) === normalizeArtistKey(artistName)) {
    return false;
  }
  if (source?.provider?.includes('youtube')) {
    if (/^[A-Za-z0-9_-]{11}$/.test(id) && !id.startsWith('UC')) {
      return false;
    }
  }
  return true;
};

const UNSKIPPED_PLAY_MIN_COMPLETION = 0.65;

export class PersonalizationEngine {
  private static instance: PersonalizationEngine;
  private pendingWrite: Promise<void> = Promise.resolve();
  private session: ListeningSession | null = null;
  private listeners = new Set<(origin: 'local' | 'remote') => void>();
  private unsubscribe: Array<() => void> = [];
  private saveDebounceTimer: ReturnType<typeof setTimeout> | null = null;
  private consecutiveSkips = 0;
  private sessionSkippedArtists = new Map<string, number>();
  private sessionCompletedArtists = new Set<string>();
  private artistResolutionCache = new Map<
    string,
    {
      spotifyUri?: string;
      genres: string[];
      resolvedFromMetadata?: boolean;
      failedAt?: number;
    }
  >();
  private inFlightArtistResolutions = new Map<
    string,
    Promise<{ spotifyUri?: string; genres: string[] }>
  >();
  private cachedListens: UserListenRecord[] | null = null;
  private cachedBlacklist: { tracks: string[]; artists: string[] } | null =
    null;

  constructor(
    private readonly profileStore: UniversalStore = createUniversalStore(
      'user_profile.json',
    ),
  ) {}

  start(): () => void {
    if (this.unsubscribe.length) {
      return () => this.stop();
    }
    this.unsubscribe = [
      eventBus.on('trackStarted', async (track) => {
        if (!track) {
          return;
        }
        if (this.session?.track.source.id === track.source.id) {
          return;
        }
        this.finishSession(false, false, true);
        this.beginSession(track, useSoundStore.getState().seek);
      }),
      eventBus.on('trackFinished', async () => this.finishSession(true)),
      eventBus.on('playbackSkipped', async () =>
        this.finishSession(false, true),
      ),
      eventBus.on('playbackSeeked', async ({ toMs }) => {
        if (this.session) {
          this.session.position = toMs / MILLISECONDS_PER_SECOND;
        }
      }),
      useSoundStore.subscribe((state, previous) => {
        if (!this.session && state.status === 'playing' && state.src) {
          const track = useQueueStore.getState().getCurrentItem()?.track;
          if (track) {
            this.beginSession(track, state.seek);
          }
        }
        const session = this.session;
        if (!session) {
          return;
        }
        const deltaMs =
          (state.seek - session.position) * MILLISECONDS_PER_SECOND;
        if (
          previous.status === 'playing' &&
          state.src === previous.src &&
          deltaMs > 0
        ) {
          session.listenedMs += deltaMs;
        }
        session.position = state.seek;
        if (state.duration > 0) {
          session.track = {
            ...session.track,
            durationMs: state.duration * MILLISECONDS_PER_SECOND,
          };
        }
        if (state.status === 'stopped') {
          this.finishSession(false, false, false);
        } else if (
          (previous.status !== 'paused' && state.status === 'paused') ||
          (!session.countedPlay && session.listenedMs >= SKIP_THRESHOLD_MS) ||
          session.listenedMs - session.savedMs >= CHECKPOINT_MS
        ) {
          this.saveSession(session, false, false);
        }
      }),
      useFavoritesStore.subscribe((state, previous) => {
        if (
          state.tracks !== previous.tracks ||
          state.artists !== previous.artists ||
          state.albums !== previous.albums
        ) {
          this.notify('local');
        }
      }),
      usePlaylistStore.subscribe((state, previous) => {
        if (state.playlists !== previous.playlists) {
          this.notify('local');
        }
      }),
    ];
    return () => this.stop();
  }

  stop(): void {
    this.finishSession(false, false, false);
    this.unsubscribe.forEach((unsubscribe) => unsubscribe());
    this.unsubscribe = [];
  }

  isArtistSkippedInSession(artistName: string): boolean {
    const normalized = normalizeArtistKey(artistName);
    return Boolean(
      normalized && (this.sessionSkippedArtists.get(normalized) ?? 0) > 0,
    );
  }

  subscribe = (
    listener: (origin: 'local' | 'remote') => void,
  ): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  notify(origin: 'local' | 'remote' = 'local'): void {
    this.listeners.forEach((listener) => listener(origin));
  }

  private beginSession(track: Track, position: number): void {
    this.session = {
      track,
      listenedMs: 0,
      savedMs: 0,
      countedPlay: false,
      position,
    };
  }

  private finishSession(
    completed: boolean,
    skipped = false,
    isTrackSwitch = false,
  ): void {
    const session = this.session;
    this.session = null;
    const implicitEarlySkip =
      isTrackSwitch &&
      !completed &&
      !skipped &&
      Boolean(
        session &&
        session.listenedMs >= MILLISECONDS_PER_SECOND &&
        session.listenedMs < SKIP_THRESHOLD_MS,
      );
    const effectiveSkipped = skipped || implicitEarlySkip;
    if (effectiveSkipped) {
      this.consecutiveSkips++;
    } else if (completed) {
      this.consecutiveSkips = 0;
    }
    if (session) {
      this.saveSession(session, completed, effectiveSkipped);
    }
  }

  private saveSession(
    session: ListeningSession,
    completed: boolean,
    skipped: boolean,
  ): void {
    const durationMs = session.track.durationMs ?? DEFAULT_DURATION_MS;
    const isNearlyComplete =
      durationMs > 0 &&
      session.listenedMs >= durationMs * COMPLETION_RATIO_THRESHOLD;
    const effectiveCompleted = completed || isNearlyComplete;

    const playCount =
      skipped && !effectiveCompleted
        ? session.countedPlay
          ? -1
          : 0
        : !session.countedPlay &&
            session.listenedMs > 0 &&
            (effectiveCompleted || session.listenedMs >= SKIP_THRESHOLD_MS)
          ? 1
          : 0;

    const skipCount = skipped && !effectiveCompleted ? 1 : 0;

    const immediateSkipCount =
      skipped &&
      !effectiveCompleted &&
      session.listenedMs < IMMEDIATE_SKIP_THRESHOLD_MS
        ? 1
        : 0;

    const listenMs = Math.max(0, session.listenedMs - session.savedMs);
    session.savedMs = session.listenedMs;
    session.countedPlay =
      effectiveCompleted ||
      (!skipped && (session.countedPlay || playCount > 0));

    const isMajorEvent =
      playCount !== 0 || skipCount > 0 || immediateSkipCount > 0 || completed;

    if (listenMs || playCount !== 0 || skipCount || immediateSkipCount) {
      void this.recordListening(
        session.track,
        listenMs,
        playCount,
        skipCount,
        immediateSkipCount,
        isMajorEvent,
      ).catch((error) => {
        void Logger.history.error(
          'Unable to save listening profile: ' + String(error),
        );
      });
    }
  }

  static getInstance(): PersonalizationEngine {
    if (!this.instance) {
      this.instance = new PersonalizationEngine();
    }
    return this.instance;
  }

  invalidateCache(): void {
    this.cachedListens = null;
    this.cachedBlacklist = null;
  }

  async getListenRecords(): Promise<UserListenRecord[]> {
    await this.pendingWrite;
    if (process.env.NODE_ENV !== 'test' && this.cachedListens) {
      return this.cachedListens;
    }
    const merged = mergeListenRecords(
      await this.profileStore.get('listens'),
      [],
    );
    if (process.env.NODE_ENV !== 'test') {
      this.cachedListens = merged;
    }
    return merged;
  }

  private enqueueProfileOp<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.pendingWrite.then(operation);
    this.pendingWrite = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  private mutate(
    update: (records: UserListenRecord[]) => Promise<UserListenRecord[]>,
    origin: 'local' | 'remote',
    persistImmediately = true,
    notifyListeners = true,
  ): Promise<void> {
    const write = this.pendingWrite.then(async () => {
      const records =
        (process.env.NODE_ENV !== 'test' ? this.cachedListens : null) ??
        mergeListenRecords(await this.profileStore.get('listens'), []);
      const updated = await update(records);
      if (
        updated === records ||
        (updated.length === records.length &&
          JSON.stringify(updated) === JSON.stringify(records))
      ) {
        this.cachedListens = records;
        return;
      }
      this.cachedListens = updated;
      this.cachedBlacklist = null;
      await this.profileStore.set('listens', updated);
      if (persistImmediately) {
        if (this.saveDebounceTimer) {
          clearTimeout(this.saveDebounceTimer);
          this.saveDebounceTimer = null;
        }
        await this.profileStore.save();
      } else {
        if (!this.saveDebounceTimer) {
          this.saveDebounceTimer = setTimeout(() => {
            this.saveDebounceTimer = null;
            void this.profileStore.save();
          }, 2000);
        }
      }
      if (notifyListeners) {
        this.notify(origin);
      }
    });
    this.pendingWrite = write.catch(() => undefined);
    return write;
  }

  async flushPendingSaves(): Promise<void> {
    if (this.saveDebounceTimer) {
      clearTimeout(this.saveDebounceTimer);
      this.saveDebounceTimer = null;
    }
    await this.pendingWrite;
    await this.profileStore.save();
  }

  async mergeRemoteListens(remoteListens: UserListenRecord[]): Promise<void> {
    await this.mutate(
      async (local) => mergeListenRecords(local, remoteListens),
      'remote',
    );
  }

  async recordPlay(
    track: Track,
    completed: boolean,
    listenMs = track.durationMs ?? DEFAULT_DURATION_MS,
  ): Promise<void> {
    const isImmediate = !completed && listenMs < IMMEDIATE_SKIP_THRESHOLD_MS;
    await this.recordListening(
      track,
      listenMs,
      completed ? 1 : 0,
      completed ? 0 : 1,
      isImmediate ? 1 : 0,
      true,
    );
  }

  private recordListening(
    track: Track,
    listenMs: number,
    playCount: number,
    skipCount: number,
    immediateSkipCount = 0,
    persistImmediately = true,
  ): Promise<void> {
    if (playCount > 0 && skipCount === 0 && isAmateurOrCoverTrack(track)) {
      return Promise.resolve();
    }
    const primaryArtistKey = normalizeArtistKey(track.artists[0]?.name || '');
    if (skipCount > 0) {
      for (const artistEntry of track.artists ?? []) {
        const normalizedKey = normalizeArtistKey(artistEntry.name);
        if (normalizedKey) {
          this.sessionCompletedArtists.delete(normalizedKey);
        }
      }
      if (primaryArtistKey) {
        this.sessionSkippedArtists.set(
          primaryArtistKey,
          (this.sessionSkippedArtists.get(primaryArtistKey) ?? 0) + 1,
        );
      }
    } else if (playCount > 0) {
      for (const artistEntry of track.artists ?? []) {
        const normalizedKey = normalizeArtistKey(artistEntry.name);
        if (normalizedKey) {
          this.sessionSkippedArtists.delete(normalizedKey);
          this.sessionCompletedArtists.add(normalizedKey);
        }
      }
    }

    const notifyListeners = persistImmediately;
    return this.mutate(
      async (records) => {
        let deviceId = await this.profileStore.get<string>('deviceId');
        if (!deviceId) {
          deviceId = crypto.randomUUID();
          await this.profileStore.set('deviceId', deviceId);
        }
        const artistName = track.artists[0]?.name || 'Unknown';
        const collaborators = (track.artists ?? [])
          .slice(1)
          .map((artistEntry) => artistEntry.name.trim())
          .filter((name) => name.length > 0 && name !== artistName);
        const trackGenres = (track.tags ?? [])
          .map((tag) => tag.toLowerCase().trim())
          .filter((tag) => tag.length > 0);
        const trackId = track.source.id || artistName + '-' + track.title;
        const existing = records.find((record) => record.trackId === trackId);
        const counters = existing?.contributions?.[deviceId];
        const now = Date.now();
        const mergedCollaborators = Array.from(
          new Set([...(existing?.collaborators ?? []), ...collaborators]),
        );
        const mergedGenres = Array.from(
          new Set([...(existing?.genres ?? []), ...trackGenres]),
        );
        const updated: UserListenRecord = {
          ...existing,
          trackId,
          title: track.title,
          artist: artistName,
          source: track.source,
          artistSource: track.artists[0]?.source ?? existing?.artistSource,
          ...(mergedCollaborators.length > 0
            ? { collaborators: mergedCollaborators }
            : {}),
          ...(mergedGenres.length > 0 ? { genres: mergedGenres } : {}),
          durationMs: track.durationMs ?? DEFAULT_DURATION_MS,
          firstPlayedAt: existing?.firstPlayedAt ?? now,
          lastPlayedAt: now,
          playCount: 0,
          skipCount: 0,
          immediateSkipCount: 0,
          totalListenMs: 0,
          contributions: {
            ...existing?.contributions,
            [deviceId]: {
              playCount: Math.max(0, (counters?.playCount ?? 0) + playCount),
              skipCount: (counters?.skipCount ?? 0) + skipCount,
              immediateSkipCount:
                (counters?.immediateSkipCount ?? 0) + immediateSkipCount,
              totalListenMs: (counters?.totalListenMs ?? 0) + listenMs,
            },
          },
        };
        const filteredRecords = records.filter(
          (record) => record.trackId !== trackId,
        );
        return mergeListenRecords(filteredRecords, [updated]);
      },
      'local',
      persistImmediately,
      notifyListeners,
    );
  }

  async getBlacklist(): Promise<{ tracks: string[]; artists: string[] }> {
    await this.pendingWrite;
    if (process.env.NODE_ENV !== 'test' && this.cachedBlacklist) {
      return this.cachedBlacklist;
    }
    const rawTracks =
      (await this.profileStore.get<string[]>('blacklistedTracks')) ?? [];
    const artists =
      (await this.profileStore.get<string[]>('blacklistedArtists')) ?? [];
    const listens =
      (process.env.NODE_ENV !== 'test' ? this.cachedListens : null) ??
      (await this.profileStore.get<UserListenRecord[]>('listens')) ??
      [];
    const rawTrackSet = new Set(rawTracks);
    const expandedTracks = [...rawTracks];

    for (const record of listens) {
      if (rawTrackSet.has(record.trackId)) {
        const extraKeys = getTrackBlacklistKeys({
          title: record.title,
          artists: [{ name: record.artist }],
          source: record.source ?? { id: record.trackId },
        });
        for (const extraKey of extraKeys) {
          if (!rawTrackSet.has(extraKey)) {
            rawTrackSet.add(extraKey);
            expandedTracks.push(extraKey);
          }
        }
      }
    }

    const result = { tracks: expandedTracks, artists };
    if (process.env.NODE_ENV !== 'test') {
      this.cachedBlacklist = result;
    }
    return result;
  }

  async blacklistTrack(
    trackId: string,
    trackMeta?: {
      title?: string;
      artists?: Array<{ name?: string }>;
      source?: { id?: string };
    },
  ): Promise<void> {
    if (this.session) {
      const sessionTrackId =
        this.session.track.source?.id ||
        `${this.session.track.artists?.[0]?.name}-${this.session.track.title}`;
      if (sessionTrackId === trackId) {
        this.session = null;
      }
    }
    const queueItems = useQueueStore.getState().items;
    const currentQueueItem = useQueueStore.getState().getCurrentItem();
    const matchedQueueTrack =
      trackMeta ??
      (currentQueueItem &&
      (currentQueueItem.track.source?.id === trackId ||
        `${currentQueueItem.track.artists?.[0]?.name}-${currentQueueItem.track.title}` ===
          trackId)
        ? currentQueueItem.track
        : queueItems.find(
            (item) =>
              item.track.source?.id === trackId ||
              `${item.track.artists?.[0]?.name}-${item.track.title}` ===
                trackId,
          )?.track);

    await this.enqueueProfileOp(async () => {
      const current =
        (await this.profileStore.get<string[]>('blacklistedTracks')) ?? [];
      const keysToAdd = new Set<string>([trackId]);

      if (matchedQueueTrack) {
        for (const extraKey of getTrackBlacklistKeys(matchedQueueTrack)) {
          keysToAdd.add(extraKey);
        }
      }

      const listens =
        (await this.profileStore.get<UserListenRecord[]>('listens')) ?? [];
      const matchedRecord = listens.find(
        (record) => record.trackId === trackId,
      );
      if (matchedRecord) {
        for (const extraKey of getTrackBlacklistKeys({
          title: matchedRecord.title,
          artists: [{ name: matchedRecord.artist }],
          source: matchedRecord.source ?? { id: matchedRecord.trackId },
        })) {
          keysToAdd.add(extraKey);
        }
      }

      const merged = Array.from(new Set([...current, ...keysToAdd]));
      if (merged.length !== current.length) {
        this.cachedBlacklist = null;
        await this.profileStore.set('blacklistedTracks', merged);
        await this.profileStore.save();
      }
      this.notify('local');
    });
  }

  async blacklistArtist(artistName: string): Promise<void> {
    const normalized = artistName.trim().toLowerCase();
    const normalizedKey = normalizeArtistKey(artistName);
    if (normalizedKey) {
      this.sessionCompletedArtists.delete(normalizedKey);
      this.sessionSkippedArtists.set(
        normalizedKey,
        (this.sessionSkippedArtists.get(normalizedKey) ?? 0) + 1,
      );
    }
    const keysToAdd = Array.from(
      new Set([normalized, normalizedKey].filter(Boolean)),
    );
    if (keysToAdd.length === 0) {
      return;
    }

    await this.enqueueProfileOp(async () => {
      const current =
        (await this.profileStore.get<string[]>('blacklistedArtists')) ?? [];
      const merged = Array.from(new Set([...current, ...keysToAdd]));
      if (merged.length !== current.length) {
        this.cachedBlacklist = null;
        await this.profileStore.set('blacklistedArtists', merged);
        await this.profileStore.save();
        this.notify('local');
      }
    });
  }

  async unblacklistTrack(
    trackId: string,
    trackMeta?: {
      title?: string;
      artists?: Array<{ name?: string }>;
      source?: { id?: string };
    },
  ): Promise<void> {
    const queueItems = useQueueStore.getState().items;
    const matchedTrack =
      trackMeta ??
      queueItems.find(
        (item) =>
          item.track.source?.id === trackId ||
          `${item.track.artists?.[0]?.name}-${item.track.title}` === trackId,
      )?.track;

    await this.enqueueProfileOp(async () => {
      const current =
        (await this.profileStore.get<string[]>('blacklistedTracks')) ?? [];
      const keysToRemove = new Set<string>([trackId]);
      if (matchedTrack) {
        for (const extraKey of getTrackBlacklistKeys(matchedTrack)) {
          keysToRemove.add(extraKey);
        }
      }
      const listens =
        (await this.profileStore.get<UserListenRecord[]>('listens')) ?? [];
      const matchedRecord = listens.find(
        (record) => record.trackId === trackId,
      );
      if (matchedRecord) {
        for (const extraKey of getTrackBlacklistKeys({
          title: matchedRecord.title,
          artists: [{ name: matchedRecord.artist }],
          source: matchedRecord.source ?? { id: matchedRecord.trackId },
        })) {
          keysToRemove.add(extraKey);
        }
      }
      this.cachedBlacklist = null;
      await this.profileStore.set(
        'blacklistedTracks',
        current.filter((id) => !keysToRemove.has(id)),
      );
      await this.profileStore.save();
      this.notify('local');
    });
  }

  async unblacklistArtist(artistName: string): Promise<void> {
    const normalized = artistName.trim().toLowerCase();
    const canonical = normalizeArtistKey(artistName);
    const keysToRemove = new Set(
      [normalized, canonical].filter((value) => value.length > 0),
    );
    await this.enqueueProfileOp(async () => {
      const current =
        (await this.profileStore.get<string[]>('blacklistedArtists')) ?? [];
      this.cachedBlacklist = null;
      await this.profileStore.set(
        'blacklistedArtists',
        current.filter((name) => !keysToRemove.has(name.trim().toLowerCase())),
      );
      await this.profileStore.save();
      this.notify('local');
    });
  }

  async mergeRemoteBlacklist(
    tracks: string[] = [],
    artists: string[] = [],
  ): Promise<void> {
    const normalizedArtists = Array.from(
      new Set(
        artists
          .filter(
            (artistItem) =>
              typeof artistItem === 'string' && artistItem.trim().length > 0,
          )
          .flatMap((artistItem) => [
            artistItem.trim().toLowerCase(),
            normalizeArtistKey(artistItem),
          ])
          .filter((artistItem) => artistItem.length > 0),
      ),
    );
    const validTracks = tracks.filter(
      (trackItem) =>
        typeof trackItem === 'string' && trackItem.trim().length > 0,
    );

    await this.enqueueProfileOp(async () => {
      const currentTracks =
        (await this.profileStore.get<string[]>('blacklistedTracks')) ?? [];
      const currentArtists =
        (await this.profileStore.get<string[]>('blacklistedArtists')) ?? [];

      const mergedTracks = Array.from(
        new Set([...currentTracks, ...validTracks]),
      );
      const mergedArtists = Array.from(
        new Set([...currentArtists, ...normalizedArtists]),
      );

      let changed = false;
      if (mergedTracks.length !== currentTracks.length) {
        await this.profileStore.set('blacklistedTracks', mergedTracks);
        changed = true;
      }
      if (mergedArtists.length !== currentArtists.length) {
        await this.profileStore.set('blacklistedArtists', mergedArtists);
        changed = true;
      }

      if (changed) {
        this.cachedBlacklist = null;
        await this.profileStore.save();
        this.notify('remote');
      }
    });
  }

  async isBlacklisted(track: Track): Promise<boolean> {
    const blacklist = await this.getBlacklist();
    return isTrackBlacklistedByList(track, blacklist);
  }

  isTrackBlacklistedByList(
    track: {
      title?: string;
      artists?: Array<{ name?: string }>;
      source?: { id?: string };
    },
    blacklist: { tracks: string[]; artists: string[] },
  ): boolean {
    return isTrackBlacklistedByList(track, blacklist);
  }

  async resolveArtistMetadata(
    artistName: string,
  ): Promise<{ spotifyUri?: string; genres: string[] }> {
    const key = normalizeArtistKey(artistName);
    if (!key || key === 'unknown') {
      return { genres: [] };
    }
    const cached = this.artistResolutionCache.get(key);
    if (cached?.spotifyUri && cached.resolvedFromMetadata) {
      return cached;
    }
    if (
      cached?.failedAt &&
      Date.now() - cached.failedAt < FAILED_METADATA_TTL_MS
    ) {
      return cached;
    }
    const existingInFlight = this.inFlightArtistResolutions.get(key);
    if (existingInFlight) {
      return existingInFlight;
    }

    const withTimeout = <T>(promise: Promise<T>): Promise<T> =>
      new Promise<T>((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error('Artist metadata resolution timed out')),
          METADATA_RESOLVE_TIMEOUT_MS,
        );
        promise.then(
          (value) => {
            clearTimeout(timer);
            resolve(value);
          },
          (error) => {
            clearTimeout(timer);
            reject(error);
          },
        );
      });

    const resolutionPromise = (async () => {
      try {
        const searchResults = await withTimeout(
          metadataHost.search({
            query: artistName,
            types: ['artists'],
            limit: 1,
          }),
        );
        const foundArtist = searchResults.artists?.[0];
        const uri = foundArtist?.source?.id ?? cached?.spotifyUri;
        if (uri) {
          let genres: string[] = cached?.genres ? [...cached.genres] : [];
          try {
            const bio = await withTimeout(metadataHost.fetchArtistBio(uri));
            if (bio?.tags && Array.isArray(bio.tags) && bio.tags.length > 0) {
              genres = bio.tags
                .map((tagItem) => tagItem.toLowerCase().trim())
                .filter(Boolean);
            } else if (genres.length === 0 && bio?.bio) {
              genres = extractGenresFromBio(bio.bio);
            }
          } catch {
            void 0;
          }
          const resolved = {
            spotifyUri: uri,
            genres,
            resolvedFromMetadata: true,
          };
          this.artistResolutionCache.set(key, resolved);
          return resolved;
        }
      } catch {
        const fallback = {
          spotifyUri: cached?.spotifyUri,
          genres: cached?.genres ?? [],
          failedAt: Date.now(),
        };
        this.artistResolutionCache.set(key, fallback);
        return fallback;
      }

      const emptyResult = {
        spotifyUri: cached?.spotifyUri,
        genres: cached?.genres ?? [],
        failedAt: Date.now(),
      };
      this.artistResolutionCache.set(key, emptyResult);
      return emptyResult;
    })();

    this.inFlightArtistResolutions.set(key, resolutionPromise);
    try {
      return await resolutionPromise;
    } finally {
      this.inFlightArtistResolutions.delete(key);
    }
  }

  async getTopArtists(): Promise<ArtistScore[]> {
    const listens = await this.getListenRecords();
    const favState = useFavoritesStore.getState();
    const playlistState = usePlaylistStore.getState();
    const blacklist = await this.getBlacklist();
    const { artists: blacklistedArtists } = blacklist;
    const normalizedBlacklistedArtists = new Set(
      blacklistedArtists.flatMap((artistItem) => [
        artistItem.toLowerCase().trim(),
        normalizeArtistKey(artistItem),
      ]),
    );

    const isArtistBlocked = (name: string): boolean => {
      const lower = name.toLowerCase().trim();
      const canonical = normalizeArtistKey(name);
      return (
        !canonical ||
        canonical === 'unknown' ||
        isSpamOrAmateurArtistName(name) ||
        normalizedBlacklistedArtists.has(lower) ||
        normalizedBlacklistedArtists.has(canonical)
      );
    };

    const artistScores: Record<string, ArtistScore> = {};
    const artistTrackBreadth = new Map<string, Set<string>>();

    const registerArtistBreadth = (name: string, trackKey: string): void => {
      const key = normalizeArtistKey(name);
      if (!key || !trackKey) {
        return;
      }
      if (!artistTrackBreadth.has(key)) {
        artistTrackBreadth.set(key, new Set());
      }
      artistTrackBreadth.get(key)!.add(trackKey);
    };

    const ensureArtist = (name: string): ArtistScore => {
      const key = normalizeArtistKey(name);
      if (!artistScores[key]) {
        const cached = this.artistResolutionCache.get(key);
        artistScores[key] = {
          name: name.trim(),
          score: 0,
          genres: cached?.genres ? [...cached.genres] : [],
          spotifyUri: cached?.spotifyUri,
        };
      } else if (
        name.trim().length > 0 &&
        name.normalize('NFD') !== name &&
        artistScores[key].name.normalize('NFD') === artistScores[key].name
      ) {
        artistScores[key].name = name.trim();
      }
      return artistScores[key];
    };

    const now = Date.now();

    for (const record of listens) {
      if (
        !record.artist ||
        record.artist === 'Unknown' ||
        isAmateurOrCoverTrack({
          title: record.title,
          artists: [{ name: record.artist }],
        }) ||
        isTrackBlacklistedByList(
          {
            title: record.title,
            artists: [{ name: record.artist }],
            source: record.source ?? { id: record.trackId },
          },
          blacklist,
        )
      ) {
        continue;
      }

      const daysAgo = Math.max(
        0,
        (now - record.lastPlayedAt) / MILLISECONDS_PER_DAY,
      );
      const recencyWeight = dualHorizonRecency(daysAgo);
      const completion = completionRate(record);
      const loopBonus = overCompletionMultiplier(record);
      const loyalty = loyaltyBonus(record);

      const implicitEarlyAbandon =
        record.playCount === 0 &&
        record.skipCount === 0 &&
        record.totalListenMs > 0 &&
        record.totalListenMs < SKIP_THRESHOLD_MS;

      const effectiveSkipCount =
        record.skipCount + (implicitEarlyAbandon ? 1 : 0);
      const effectiveImmediateSkips =
        (record.immediateSkipCount ?? 0) +
        (implicitEarlyAbandon &&
        record.totalListenMs < IMMEDIATE_SKIP_THRESHOLD_MS
          ? 1
          : 0);

      if (
        record.playCount <= 0 &&
        (effectiveSkipCount > 0 || effectiveImmediateSkips > 0)
      ) {
        if (!isArtistBlocked(record.artist)) {
          const entry = ensureArtist(record.artist);
          const skipDrag =
            (effectiveSkipCount * 1.5 + effectiveImmediateSkips * 2.5) *
            recencyWeight;
          entry.score -= skipDrag;
        }
        continue;
      }

      const isReplayIn24h =
        daysAgo <= REPLAY_WINDOW_DAYS &&
        record.playCount > 1 &&
        completion >= 0.5;
      const replayMultiplier = isReplayIn24h ? 2.0 : 1.0;

      const immediatePenalty =
        effectiveImmediateSkips > 0
          ? Math.pow(0.25, effectiveImmediateSkips)
          : 1.0;

      const skipPenalty =
        effectiveSkipCount > 0
          ? Math.max(
              0.2,
              1 -
                (effectiveSkipCount / (record.playCount + effectiveSkipCount)) *
                  0.65,
            )
          : 1;

      const effectiveArtistCompletion =
        effectiveSkipCount === 0 &&
        effectiveImmediateSkips === 0 &&
        record.playCount > 0
          ? Math.max(UNSKIPPED_PLAY_MIN_COMPLETION, completion)
          : completion;

      const lowCompletionPenalty =
        effectiveArtistCompletion < 0.35
          ? 0.25
          : effectiveArtistCompletion < 0.55
            ? 0.65
            : 1.0;

      const dampedPlays = Math.pow(Math.max(0, record.playCount), 0.85);
      const recentTasteMultiplier =
        daysAgo <= 1 ? 2.2 : daysAgo <= 7 ? 1.5 : 1.0;

      const score =
        dampedPlays *
        Math.pow(effectiveArtistCompletion, 2) *
        recencyWeight *
        recentTasteMultiplier *
        LISTEN_SCORE_MULTIPLIER *
        (1 + loyalty * 0.3) *
        replayMultiplier *
        loopBonus *
        skipPenalty *
        immediatePenalty *
        lowCompletionPenalty;

      if (!isArtistBlocked(record.artist)) {
        const entry = ensureArtist(record.artist);
        entry.score += score;
        if (effectiveArtistCompletion >= 0.55 && record.playCount > 0) {
          registerArtistBreadth(record.artist, record.trackId);
        }

        const parentTrackId = record.source?.id || record.trackId;
        if (
          isValidArtistSourceId(
            record.artistSource,
            parentTrackId,
            record.artist,
          )
        ) {
          if (record.artistSource?.provider === 'spotify') {
            entry.spotifyUri = record.artistSource.id;
          } else if (!entry.spotifyUri && record.artistSource?.id) {
            entry.spotifyUri = record.artistSource.id;
          }
        }

        if (record.genres && record.genres.length > 0) {
          entry.genres = Array.from(
            new Set([...(entry.genres ?? []), ...record.genres]),
          );
        }
      }

      for (const collaborator of record.collaborators ?? []) {
        const cleanCollaborator = collaborator.trim();
        if (isArtistBlocked(cleanCollaborator)) {
          continue;
        }
        const collabEntry = ensureArtist(cleanCollaborator);
        collabEntry.score += score * COLLABORATOR_AFFINITY_WEIGHT;
        if (effectiveArtistCompletion >= 0.55 && record.playCount > 0) {
          registerArtistBreadth(cleanCollaborator, record.trackId);
        }
        if (record.genres && record.genres.length > 0) {
          collabEntry.genres = Array.from(
            new Set([...(collabEntry.genres ?? []), ...record.genres]),
          );
        }
      }
    }

    const favTrackArtistCounts = new Map<string, number>();
    for (const favTrack of favState.tracks) {
      const daysAgo = favTrack.addedAtIso
        ? Math.max(
            0,
            (now - new Date(favTrack.addedAtIso).getTime()) /
              MILLISECONDS_PER_DAY,
          )
        : 30;
      const trackDecay = Math.max(0.35, dualHorizonRecency(daysAgo));
      const favTrackId =
        favTrack.ref.source?.id ||
        `${favTrack.ref.artists?.[0]?.name ?? ''}-${favTrack.ref.title}`;
      (favTrack.ref.artists ?? []).forEach((artistEntry, index) => {
        const artistName = artistEntry.name;
        if (artistName && !isArtistBlocked(artistName)) {
          const artistKey = normalizeArtistKey(artistName);
          const previousCount = favTrackArtistCounts.get(artistKey) ?? 0;
          favTrackArtistCounts.set(artistKey, previousCount + 1);
          const diminishing = 1 / (1 + previousCount * 1.3);
          const weight = index === 0 ? 10 : 10 * COLLABORATOR_AFFINITY_WEIGHT;
          const scoredEntry = ensureArtist(artistName);
          scoredEntry.score += weight * trackDecay * diminishing;
          registerArtistBreadth(artistName, favTrackId);
          if (
            isValidArtistSourceId(
              artistEntry.source,
              favTrack.ref.source?.id,
              artistName,
            )
          ) {
            if (artistEntry.source?.provider === 'spotify') {
              scoredEntry.spotifyUri = artistEntry.source.id;
            } else if (!scoredEntry.spotifyUri && artistEntry.source?.id) {
              scoredEntry.spotifyUri = artistEntry.source.id;
            }
          }
        }
      });
    }

    for (const favArtist of favState.artists) {
      const artist = favArtist.ref.name;
      if (artist && !isArtistBlocked(artist)) {
        const entry = ensureArtist(artist);
        entry.score += 26;
        if (isValidArtistSourceId(favArtist.ref.source, undefined, artist)) {
          if (favArtist.ref.source?.provider === 'spotify') {
            entry.spotifyUri = favArtist.ref.source.id;
          } else if (!entry.spotifyUri && favArtist.ref.source?.id) {
            entry.spotifyUri = favArtist.ref.source.id;
          }
        }
      }
    }

    for (const favAlbum of favState.albums ?? []) {
      (favAlbum.ref.artists ?? []).forEach((artistEntry, index) => {
        const artistName = artistEntry.name;
        if (artistName && !isArtistBlocked(artistName)) {
          const entry = ensureArtist(artistName);
          entry.score += index === 0 ? 16 : 16 * COLLABORATOR_AFFINITY_WEIGHT;
          if (
            isValidArtistSourceId(
              artistEntry.source,
              favAlbum.ref.source?.id,
              artistName,
            )
          ) {
            if (artistEntry.source?.provider === 'spotify') {
              entry.spotifyUri = artistEntry.source.id;
            } else if (!entry.spotifyUri && artistEntry.source?.id) {
              entry.spotifyUri = artistEntry.source.id;
            }
          }
        }
      });
    }

    const playlistArtistCounts = new Map<string, number>();
    playlistState.playlists.forEach((playlist) => {
      for (const item of playlist.items || []) {
        const itemTrackId =
          item.track?.source?.id ||
          `${item.track?.artists?.[0]?.name ?? ''}-${item.track?.title ?? ''}`;
        (item.track?.artists ?? []).forEach((artistEntry, index) => {
          const artist = artistEntry.name;
          if (artist && !isArtistBlocked(artist)) {
            const artistKey = normalizeArtistKey(artist);
            const previousCount = playlistArtistCounts.get(artistKey) ?? 0;
            playlistArtistCounts.set(artistKey, previousCount + 1);
            const diminishing = 1 / (1 + previousCount * 0.8);
            const entry = ensureArtist(artist);
            const baseWeight =
              index === 0 ? 6 : 6 * COLLABORATOR_AFFINITY_WEIGHT;
            entry.score += baseWeight * diminishing;
            registerArtistBreadth(artist, itemTrackId);
            const artistSource = artistEntry.source;
            if (
              isValidArtistSourceId(
                artistSource,
                item.track?.source?.id,
                artist,
              )
            ) {
              if (artistSource?.provider === 'spotify') {
                entry.spotifyUri = artistSource.id;
              } else if (!entry.spotifyUri && artistSource?.id) {
                entry.spotifyUri = artistSource.id;
              }
            }
          }
        });
      }
    });

    for (const [artistKey, entry] of Object.entries(artistScores)) {
      const breadthCount = artistTrackBreadth.get(artistKey)?.size ?? 0;
      if (entry.score > 0 && breadthCount > 1) {
        const breadthMultiplier = 1 + Math.min(0.6, (breadthCount - 1) * 0.12);
        entry.score *= breadthMultiplier;
      }
      if (entry.spotifyUri) {
        const existingCache = this.artistResolutionCache.get(artistKey);
        const mergedGenres =
          entry.genres && entry.genres.length > 0
            ? entry.genres
            : (existingCache?.genres ?? []);
        this.artistResolutionCache.set(artistKey, {
          spotifyUri: entry.spotifyUri,
          genres: mergedGenres,
          resolvedFromMetadata:
            existingCache?.resolvedFromMetadata ?? mergedGenres.length > 0,
        });
      }
    }

    const sorted = Object.values(artistScores)
      .filter((artist) => artist.score > 0)
      .sort((first, second) => second.score - first.score);

    const artistsToResolve = sorted
      .slice(0, 8)
      .filter(
        (artist) =>
          !artist.spotifyUri || !artist.genres || artist.genres.length === 0,
      )
      .slice(0, MAX_REMOTE_ARTIST_RESOLUTIONS);

    if (artistsToResolve.length > 0) {
      await Promise.allSettled(
        artistsToResolve.map(async (artist) => {
          const meta = await this.resolveArtistMetadata(artist.name);
          if (meta.spotifyUri && !artist.spotifyUri) {
            artist.spotifyUri = meta.spotifyUri;
          }
          if (meta.genres && meta.genres.length > 0) {
            artist.genres = Array.from(
              new Set([...(artist.genres ?? []), ...meta.genres]),
            );
          }
        }),
      );
    }

    return sorted;
  }

  async getTopArtistNames(): Promise<string[]> {
    const scored = await this.getTopArtists();
    return scored.map((entry) => entry.name);
  }

  async getTopGenres(
    limit = 10,
    precomputedTopArtists?: ArtistScore[],
  ): Promise<GenreScore[]> {
    const topArtists = precomputedTopArtists ?? (await this.getTopArtists());
    const genreMap = new Map<string, number>();

    for (const artist of topArtists) {
      for (const genre of artist.genres ?? []) {
        const clean = genre.toLowerCase().trim();
        if (clean.length > 1) {
          genreMap.set(clean, (genreMap.get(clean) ?? 0) + artist.score);
        }
      }
    }

    return Array.from(genreMap.entries())
      .map(([genre, score]) => ({ genre, score }))
      .sort((first, second) => second.score - first.score)
      .slice(0, limit);
  }

  async getSeedTracks(limit = 10, seed = 0): Promise<Track[]> {
    const listens = await this.getListenRecords();
    const blacklist = await this.getBlacklist();
    const { artists: blacklistedArtists } = blacklist;
    const normalizedBlacklistedArtists = new Set(
      blacklistedArtists.flatMap((artistItem) => [
        artistItem.toLowerCase().trim(),
        normalizeArtistKey(artistItem),
      ]),
    );
    const now = Date.now();

    const rankedListens = listens
      .filter((record) => {
        const hasValidUnSkippedPlay =
          record.skipCount === 0 &&
          (record.immediateSkipCount ?? 0) === 0 &&
          record.totalListenMs >= SKIP_THRESHOLD_MS;
        if (
          record.playCount <= 0 ||
          (completionRate(record) <= 0.5 && !hasValidUnSkippedPlay)
        ) {
          return false;
        }
        if (
          isAmateurOrCoverTrack({
            title: record.title,
            artists: [{ name: record.artist }],
          })
        ) {
          return false;
        }
        if (
          isTrackBlacklistedByList(
            {
              title: record.title,
              artists: [{ name: record.artist }],
              source: record.source ?? { id: record.trackId },
            },
            blacklist,
          )
        ) {
          return false;
        }
        const artistKey = normalizeArtistKey(record.artist);
        if (
          normalizedBlacklistedArtists.has(
            record.artist.toLowerCase().trim(),
          ) ||
          normalizedBlacklistedArtists.has(artistKey)
        ) {
          return false;
        }
        return true;
      })
      .sort((first, second) => {
        const firstScore =
          first.playCount *
          completionRate(first) *
          overCompletionMultiplier(first) *
          dualHorizonRecency(
            Math.max(0, (now - first.lastPlayedAt) / MILLISECONDS_PER_DAY),
          );
        const secondScore =
          second.playCount *
          completionRate(second) *
          overCompletionMultiplier(second) *
          dualHorizonRecency(
            Math.max(0, (now - second.lastPlayedAt) / MILLISECONDS_PER_DAY),
          );
        return secondScore - firstScore;
      })
      .map((record) => ({
        title: record.title,
        artists: [
          { name: record.artist, roles: [], source: record.artistSource },
          ...(record.collaborators ?? []).map((collaborator) => ({
            name: collaborator,
            roles: [],
          })),
        ],
        source: record.source ?? { provider: 'unknown', id: record.trackId },
        durationMs: record.durationMs,
        artwork: undefined,
      }));

    const rotateItems = <T>(items: T[], poolCap: number): T[] => {
      if (seed <= 0 || items.length <= 1) {
        return items;
      }
      const poolSize = Math.min(items.length, poolCap);
      const offset = seed % poolSize;
      return [
        ...items.slice(offset, poolSize),
        ...items.slice(0, offset),
        ...items.slice(poolSize),
      ];
    };

    const orderedListens = rotateItems(rankedListens, Math.max(limit * 3, 12));

    const learnedSeeds: Track[] = [];
    const seenSignatures = new Set<string>();
    const seenSeedArtists = new Set<string>();

    const maxLearnedFirstPass = Math.max(1, Math.ceil(limit * 0.6));
    for (const candidateTrack of orderedListens) {
      if (learnedSeeds.length >= maxLearnedFirstPass) {
        break;
      }
      const artistKey = normalizeArtistKey(
        candidateTrack.artists?.[0]?.name ?? '',
      );
      const signature = normalizeTrackSignature(candidateTrack);
      if (
        (signature && seenSignatures.has(signature)) ||
        (artistKey && seenSeedArtists.has(artistKey))
      ) {
        continue;
      }
      if (signature) {
        seenSignatures.add(signature);
      }
      if (artistKey) {
        seenSeedArtists.add(artistKey);
      }
      learnedSeeds.push(candidateTrack);
    }

    const favoriteTracks = rotateItems(
      useFavoritesStore.getState().tracks,
      Math.max(limit * 3, 12),
    );
    for (const favEntry of favoriteTracks) {
      if (learnedSeeds.length >= limit) {
        break;
      }
      const ref = favEntry.ref;
      if (isTrackBlacklistedByList(ref, blacklist)) {
        continue;
      }
      if (
        (ref.artists ?? []).some(
          (artistItem) =>
            normalizedBlacklistedArtists.has(
              artistItem.name.toLowerCase().trim(),
            ) ||
            normalizedBlacklistedArtists.has(
              normalizeArtistKey(artistItem.name),
            ),
        )
      ) {
        continue;
      }
      const candidateTrack: Track = {
        title: ref.title,
        artists: (ref.artists ?? []).map((artistItem) => ({
          name: artistItem.name,
          roles: [],
          source: artistItem.source,
        })),
        source: ref.source,
        artwork: ref.artwork,
      };
      const signature = normalizeTrackSignature(candidateTrack);
      const artistKey = normalizeArtistKey(
        candidateTrack.artists?.[0]?.name ?? '',
      );
      if (
        (signature && seenSignatures.has(signature)) ||
        (artistKey && seenSeedArtists.has(artistKey))
      ) {
        continue;
      }
      if (signature) {
        seenSignatures.add(signature);
      }
      if (artistKey) {
        seenSeedArtists.add(artistKey);
      }
      learnedSeeds.push(candidateTrack);
    }

    const playlists = Array.from(
      usePlaylistStore.getState().playlists.values(),
    );
    for (const playlist of playlists) {
      if (learnedSeeds.length >= limit) {
        break;
      }
      for (const item of playlist.items || []) {
        if (learnedSeeds.length >= limit) {
          break;
        }
        const candidateTrack = item.track;
        if (!candidateTrack) {
          continue;
        }
        if (isTrackBlacklistedByList(candidateTrack, blacklist)) {
          continue;
        }
        if (
          (candidateTrack.artists ?? []).some(
            (artistItem) =>
              normalizedBlacklistedArtists.has(
                artistItem.name.toLowerCase().trim(),
              ) ||
              normalizedBlacklistedArtists.has(
                normalizeArtistKey(artistItem.name),
              ),
          )
        ) {
          continue;
        }
        const signature = normalizeTrackSignature(candidateTrack);
        const artistKey = normalizeArtistKey(
          candidateTrack.artists?.[0]?.name ?? '',
        );
        if (
          (signature && seenSignatures.has(signature)) ||
          (artistKey && seenSeedArtists.has(artistKey))
        ) {
          continue;
        }
        if (signature) {
          seenSignatures.add(signature);
        }
        if (artistKey) {
          seenSeedArtists.add(artistKey);
        }
        learnedSeeds.push(candidateTrack);
      }
    }

    const favoriteArtists = useFavoritesStore.getState().artists;
    for (const favArtist of favoriteArtists) {
      if (learnedSeeds.length >= limit) {
        break;
      }
      const artistName = favArtist.ref?.name;
      if (!artistName) {
        continue;
      }
      const artistKey = normalizeArtistKey(artistName);
      if (
        normalizedBlacklistedArtists.has(artistName.toLowerCase().trim()) ||
        normalizedBlacklistedArtists.has(artistKey)
      ) {
        continue;
      }
      if (artistKey && seenSeedArtists.has(artistKey)) {
        continue;
      }
      if (artistKey) {
        seenSeedArtists.add(artistKey);
      }
      const artistSeedTrack: Track = {
        title: '',
        artists: [
          {
            name: artistName,
            roles: [],
            source: favArtist.ref.source,
          },
        ],
        source: favArtist.ref.source ?? {
          provider: 'artist-favorite',
          id: artistName,
        },
      };
      learnedSeeds.push(artistSeedTrack);
    }

    const favoriteAlbums = rotateItems(
      useFavoritesStore.getState().albums ?? [],
      Math.max(limit * 2, 10),
    );
    for (const favAlbum of favoriteAlbums) {
      if (learnedSeeds.length >= limit) {
        break;
      }
      const ref = favAlbum.ref;
      if (!ref?.title) {
        continue;
      }
      const primaryArtist = ref.artists?.[0];
      const artistKey = normalizeArtistKey(primaryArtist?.name ?? '');
      if (
        primaryArtist?.name &&
        (normalizedBlacklistedArtists.has(
          primaryArtist.name.toLowerCase().trim(),
        ) ||
          normalizedBlacklistedArtists.has(artistKey))
      ) {
        continue;
      }
      const albumSeedTrack: Track = {
        title: ref.title,
        artists: (ref.artists ?? []).map((albumArtist) => ({
          name: albumArtist.name,
          roles: [],
          source: albumArtist.source,
        })),
        source: ref.source ?? {
          provider: 'album-favorite',
          id: ref.title,
        },
        artwork: ref.artwork,
      };
      const signature = normalizeTrackSignature(albumSeedTrack);
      if (signature && seenSignatures.has(signature)) {
        continue;
      }
      if (signature) {
        seenSignatures.add(signature);
      }
      if (artistKey) {
        seenSeedArtists.add(artistKey);
      }
      learnedSeeds.push(albumSeedTrack);
    }

    for (const candidateTrack of orderedListens) {
      if (learnedSeeds.length >= limit) {
        break;
      }
      const signature = normalizeTrackSignature(candidateTrack);
      if (signature && seenSignatures.has(signature)) {
        continue;
      }
      if (signature) {
        seenSignatures.add(signature);
      }
      learnedSeeds.push(candidateTrack);
    }

    for (const playlist of playlists) {
      if (learnedSeeds.length >= limit) {
        break;
      }
      for (const item of playlist.items || []) {
        if (learnedSeeds.length >= limit) {
          break;
        }
        const candidateTrack = item.track;
        if (!candidateTrack) {
          continue;
        }
        if (isTrackBlacklistedByList(candidateTrack, blacklist)) {
          continue;
        }
        if (
          (candidateTrack.artists ?? []).some(
            (artistItem) =>
              normalizedBlacklistedArtists.has(
                artistItem.name.toLowerCase().trim(),
              ) ||
              normalizedBlacklistedArtists.has(
                normalizeArtistKey(artistItem.name),
              ),
          )
        ) {
          continue;
        }
        const signature = normalizeTrackSignature(candidateTrack);
        if (signature && seenSignatures.has(signature)) {
          continue;
        }
        if (signature) {
          seenSignatures.add(signature);
        }
        learnedSeeds.push(candidateTrack);
      }
    }

    return learnedSeeds;
  }

  scoreAndRankTracks(
    candidates: Array<{
      track: Track;
      source: 'topTracks' | 'related' | 'radio' | 'search';
    }>,
    topArtists: ArtistScore[],
    listens: UserListenRecord[] = [],
    blacklists: { tracks: string[]; artists: string[] } = {
      tracks: [],
      artists: [],
    },
    variety: number = 0.5,
    seed: number = 0,
    options?: {
      excludeFavorites?: boolean;
      maxFavoriteRatio?: number;
    },
  ): Track[] {
    const now = Date.now();
    const currentDaypart = getDaypart(now);
    const listeningByTrack = new Map<string, UserListenRecord>();
    const listeningBySignature = new Map<string, UserListenRecord>();
    const daypartArtists = new Set<string>();

    for (const record of listens) {
      listeningByTrack.set(record.trackId, record);
      const signature = normalizeTrackSignature({
        title: record.title,
        artists: [{ name: record.artist }],
      });
      if (signature && !listeningBySignature.has(signature)) {
        listeningBySignature.set(signature, record);
      }
      if (
        record.playCount > 0 &&
        record.lastPlayedAt > 0 &&
        getDaypart(record.lastPlayedAt) === currentDaypart
      ) {
        daypartArtists.add(normalizeArtistKey(record.artist));
        for (const collaborator of record.collaborators ?? []) {
          daypartArtists.add(normalizeArtistKey(collaborator));
        }
      }
    }

    const artistAffinityMap = new Map<string, number>();
    const maxScore = Math.max(1, ...topArtists.map((artist) => artist.score));
    for (const artist of topArtists) {
      const normalizedAffinity =
        Math.log(1 + Math.max(0, artist.score)) / Math.log(1 + maxScore);
      const key = normalizeArtistKey(artist.name);
      artistAffinityMap.set(
        key,
        Math.max(artistAffinityMap.get(key) ?? 0, normalizedAffinity),
      );
    }

    const userGenreWeights = new Map<string, number>();
    for (const artist of topArtists) {
      const artistWeight =
        artistAffinityMap.get(normalizeArtistKey(artist.name)) ?? 0;
      for (const genre of artist.genres ?? []) {
        const clean = genre.toLowerCase().trim();
        if (clean) {
          userGenreWeights.set(
            clean,
            (userGenreWeights.get(clean) ?? 0) + artistWeight,
          );
        }
      }
    }
    const maxGenreWeight = Math.max(
      1,
      ...Array.from(userGenreWeights.values()),
    );

    const sourceWeights: Record<string, number> = {
      related: 1.0,
      radio: 0.85,
      topTracks: 0.75,
      search: 0.45,
    };

    const seenIds = new Set<string>();
    const seenSignatures = new Set<string>();
    const seenCleanTitles = new Set<string>();
    const artistTrackCount = new Map<string, number>();

    const familiarCandidates: Array<{
      track: Track;
      score: number;
      isFavTrack: boolean;
    }> = [];
    const relatedCandidates: Array<{
      track: Track;
      score: number;
      isFavTrack: boolean;
    }> = [];
    const discoveryCandidates: Array<{
      track: Track;
      score: number;
      isFavTrack: boolean;
    }> = [];
    const favoriteOverflowCandidates: Array<{
      track: Track;
      score: number;
      isFavTrack: boolean;
    }> = [];

    const hasSkipStreak = this.consecutiveSkips >= 3;

    const favTracks = useFavoritesStore.getState().tracks;
    const favTrackIdSet = new Set<string>();
    const favTrackSignatureSet = new Set<string>();
    for (const favEntry of favTracks) {
      if (favEntry.ref.source?.id) {
        favTrackIdSet.add(favEntry.ref.source.id.toLowerCase().trim());
      }
      const favSignature = normalizeTrackSignature(favEntry.ref);
      if (favSignature) {
        favTrackSignatureSet.add(favSignature);
      }
    }
    const favArtists = useFavoritesStore.getState().artists;
    const favAlbums = useFavoritesStore.getState().albums ?? [];
    const favArtistKeySet = new Set<string>();
    for (const favArtist of favArtists) {
      const normalized = normalizeArtistKey(favArtist.ref.name);
      if (normalized) {
        favArtistKeySet.add(normalized);
      }
    }
    for (const favAlbum of favAlbums) {
      for (const albumArtist of favAlbum.ref.artists ?? []) {
        const normalized = normalizeArtistKey(albumArtist.name);
        if (normalized) {
          favArtistKeySet.add(normalized);
        }
      }
    }
    const normalizedBlacklistedArtists = new Set(
      blacklists.artists.flatMap((artistItem) => [
        artistItem.toLowerCase().trim(),
        normalizeArtistKey(artistItem),
      ]),
    );
    const currentPlayingTrack = useQueueStore
      .getState()
      .getCurrentItem()?.track;
    const currentTags = new Set(
      (currentPlayingTrack?.tags ?? []).map((tagItem) =>
        tagItem.toLowerCase().trim(),
      ),
    );

    for (const candidate of candidates) {
      if (isAmateurOrCoverTrack(candidate.track)) {
        continue;
      }
      const trackId =
        candidate.track.source?.id ||
        `${candidate.track.artists?.[0]?.name}-${candidate.track.title}`;
      const signature = normalizeTrackSignature(candidate.track);
      const cleanTitle = cleanTrackTitle(candidate.track.title ?? '');
      if (
        seenIds.has(trackId) ||
        (signature.length > 0 && seenSignatures.has(signature)) ||
        (cleanTitle.length >= 3 && seenCleanTitles.has(cleanTitle))
      ) {
        continue;
      }
      seenIds.add(trackId);
      if (signature.length > 0) {
        seenSignatures.add(signature);
      }
      if (cleanTitle.length >= 3) {
        seenCleanTitles.add(cleanTitle);
      }

      const candidateArtists = (candidate.track.artists ?? [])
        .map((artistItem) => normalizeArtistKey(artistItem.name))
        .filter(Boolean);
      const rawCandidateArtists = (candidate.track.artists ?? [])
        .map((artistItem) => artistItem.name.toLowerCase().trim())
        .filter(Boolean);

      if (
        isTrackBlacklistedByList(candidate.track, blacklists) ||
        blacklists.tracks.includes(trackId) ||
        candidateArtists.some((artistKey) =>
          normalizedBlacklistedArtists.has(artistKey),
        ) ||
        rawCandidateArtists.some((artistKey) =>
          normalizedBlacklistedArtists.has(artistKey),
        )
      ) {
        continue;
      }

      let maxAffinity = 0;
      let totalAffinity = 0;
      let matchedAffinityArtists = 0;
      for (const artistKey of candidateArtists) {
        const artistAffinity = artistAffinityMap.get(artistKey) ?? 0;
        if (artistAffinity > 0) {
          matchedAffinityArtists++;
          maxAffinity = Math.max(maxAffinity, artistAffinity);
          totalAffinity += artistAffinity;
        }
      }
      const secondaryAffinity = Math.max(0, totalAffinity - maxAffinity);
      let affinity = Math.min(1.35, maxAffinity + secondaryAffinity * 0.35);
      const collaborationMultiplier =
        matchedAffinityArtists >= 2 ? COLLABORATION_SYNERGY_MULTIPLIER : 1.0;

      if (affinity === 0 && userGenreWeights.size > 0) {
        const candidateTags = (candidate.track.tags ?? []).map((tagItem) =>
          tagItem.toLowerCase().trim(),
        );
        let bestGenreScore = 0;
        for (const tag of candidateTags) {
          if (userGenreWeights.has(tag)) {
            bestGenreScore = Math.max(
              bestGenreScore,
              userGenreWeights.get(tag)! / maxGenreWeight,
            );
          }
        }
        if (bestGenreScore > 0) {
          affinity = bestGenreScore * 0.75;
        }
      }

      const sourceBonus = sourceWeights[candidate.source] ?? 0.5;
      const freshnessNoise = getDeterministicJitter(trackId, seed);
      const listen =
        listeningByTrack.get(trackId) ??
        (signature ? listeningBySignature.get(signature) : undefined);

      const implicitEarlyAbandon = Boolean(
        listen &&
        listen.playCount === 0 &&
        listen.skipCount === 0 &&
        listen.totalListenMs > 0 &&
        listen.totalListenMs < SKIP_THRESHOLD_MS,
      );
      const effectiveSkipCount =
        (listen?.skipCount ?? 0) + (implicitEarlyAbandon ? 1 : 0);
      const effectiveImmediateSkips =
        (listen?.immediateSkipCount ?? 0) +
        (implicitEarlyAbandon &&
        (listen?.totalListenMs ?? 0) < IMMEDIATE_SKIP_THRESHOLD_MS
          ? 1
          : 0);

      const skipRatio =
        listen && effectiveSkipCount > 0
          ? effectiveSkipCount / (effectiveSkipCount + listen.playCount)
          : 0;
      const skipWeight = 1 - skipRatio * 0.85;

      const immediatePenalty =
        effectiveImmediateSkips > 0
          ? Math.pow(0.2, effectiveImmediateSkips)
          : 1.0;

      let sessionSkipPenalty = 1.0;
      for (const artistKey of candidateArtists) {
        const sessionSkips = this.sessionSkippedArtists.get(artistKey) ?? 0;
        if (sessionSkips > 0) {
          sessionSkipPenalty = Math.min(
            sessionSkipPenalty,
            Math.pow(SESSION_SKIP_DECAY_BASE, sessionSkips),
          );
        }
      }

      let cooldownMultiplier = 1.0;
      if (listen?.lastPlayedAt) {
        const timeSincePlay = now - listen.lastPlayedAt;
        if (timeSincePlay >= 0 && timeSincePlay < SHORT_COOLDOWN_MS) {
          cooldownMultiplier =
            0.04 + (timeSincePlay / SHORT_COOLDOWN_MS) * 0.08;
        } else if (
          timeSincePlay >= SHORT_COOLDOWN_MS &&
          timeSincePlay < MEDIUM_COOLDOWN_MS
        ) {
          cooldownMultiplier =
            0.12 +
            ((timeSincePlay - SHORT_COOLDOWN_MS) /
              (MEDIUM_COOLDOWN_MS - SHORT_COOLDOWN_MS)) *
              0.28;
        } else if (
          timeSincePlay >= MEDIUM_COOLDOWN_MS &&
          timeSincePlay < COOLDOWN_WINDOW_MS
        ) {
          cooldownMultiplier =
            0.4 +
            ((timeSincePlay - MEDIUM_COOLDOWN_MS) /
              (COOLDOWN_WINDOW_MS - MEDIUM_COOLDOWN_MS)) *
              0.45;
        }
      }

      const isFavTrack =
        favTrackIdSet.has(trackId.toLowerCase().trim()) ||
        (signature.length > 0 && favTrackSignatureSet.has(signature));
      const isFavArtist = candidateArtists.some((artistKey) =>
        favArtistKeySet.has(artistKey),
      );

      let trackQualityMultiplier = 1.0;
      if (listen && listen.playCount > 0) {
        const completion = completionRate(listen);
        const overComp = overCompletionMultiplier(listen);
        if (completion < 0.5) {
          trackQualityMultiplier = Math.max(
            0.2,
            Math.pow(completion / 0.5, 1.5),
          );
        } else if (listen.playCount >= 3) {
          trackQualityMultiplier = Math.max(
            0.22,
            1 - (listen.playCount - 2) * 0.13,
          );
        } else if (
          completion >= 0.7 &&
          listen.lastPlayedAt &&
          now - listen.lastPlayedAt > 14 * MILLISECONDS_PER_DAY
        ) {
          trackQualityMultiplier = 1.1;
        } else if (completion >= 0.75) {
          trackQualityMultiplier =
            (1 +
              Math.min(
                0.18,
                Math.log2(1 + listen.playCount) * 0.06 * completion,
              )) *
            overComp;
        }
      } else if (!listen && (affinity > 0.2 || isFavArtist)) {
        trackQualityMultiplier = 1.42;
      }

      const streakMultiplier = hasSkipStreak
        ? candidate.source === 'topTracks'
          ? 1.35
          : 0.7
        : 1.0;

      const libraryMultiplier = isFavTrack
        ? (listen?.playCount ?? 0) >= 2
          ? 0.14
          : 0.26
        : isFavArtist && !listen
          ? 1.24
          : 1.0;

      const daypartMultiplier = candidateArtists.some((artistKey) =>
        daypartArtists.has(artistKey),
      )
        ? DAYPART_RESONANCE_MULTIPLIER
        : 1.0;

      let sessionTransitionMultiplier = 1.0;
      if (currentTags.size > 0 && candidate.track.tags) {
        const candidateTags = candidate.track.tags.map((tagItem) =>
          tagItem.toLowerCase().trim(),
        );
        if (candidateTags.some((tag) => currentTags.has(tag))) {
          sessionTransitionMultiplier = 1.25;
        }
      }
      if (
        candidateArtists.some((artistKey) =>
          this.sessionCompletedArtists.has(artistKey),
        )
      ) {
        sessionTransitionMultiplier *= SESSION_MOMENTUM_MULTIPLIER;
      }

      const finalScore =
        (affinity * 0.35 + sourceBonus * 0.2 + 0.15 + freshnessNoise * 0.3) *
        collaborationMultiplier *
        skipWeight *
        immediatePenalty *
        sessionSkipPenalty *
        cooldownMultiplier *
        trackQualityMultiplier *
        streakMultiplier *
        libraryMultiplier *
        daypartMultiplier *
        sessionTransitionMultiplier;

      const item = { track: candidate.track, score: finalScore, isFavTrack };

      if (isFavTrack) {
        favoriteOverflowCandidates.push(item);
      } else if (candidate.source === 'topTracks') {
        familiarCandidates.push(item);
      } else if (candidate.source === 'related') {
        relatedCandidates.push(item);
      } else {
        discoveryCandidates.push(item);
      }
    }

    familiarCandidates.sort((first, second) => second.score - first.score);
    relatedCandidates.sort((first, second) => second.score - first.score);
    discoveryCandidates.sort((first, second) => second.score - first.score);
    favoriteOverflowCandidates.sort(
      (first, second) => second.score - first.score,
    );

    const nonFavoriteCount =
      familiarCandidates.length +
      relatedCandidates.length +
      discoveryCandidates.length;
    const totalDesired =
      nonFavoriteCount > 0
        ? nonFavoriteCount
        : favoriteOverflowCandidates.length;
    const familiarWeight = hasSkipStreak
      ? 0.55
      : Math.max(0.12, 0.42 - variety * 0.3);
    const relatedWeight = hasSkipStreak ? 0.25 : 0.32 + variety * 0.12;
    const targetFamiliar = Math.round(totalDesired * familiarWeight);
    const targetRelated = Math.round(totalDesired * relatedWeight);

    const dynamicMaxTracks = Math.max(1, Math.round(3 - variety * 1.5));
    const merged: Track[] = [];
    const primaryFallbackArtist = '';
    const pushFromPool = (
      pool: Array<{ track: Track; score: number }>,
      count: number,
    ) => {
      let added = 0;
      for (const entry of pool) {
        const artist = normalizeArtistKey(
          entry.track.artists[0]?.name ?? primaryFallbackArtist,
        );
        const currentCount = artistTrackCount.get(artist) ?? 0;
        if (currentCount >= dynamicMaxTracks) {
          continue;
        }
        artistTrackCount.set(artist, currentCount + 1);
        merged.push(entry.track);
        added++;
        if (count > 0 && added >= count) {
          break;
        }
      }
    };

    pushFromPool(familiarCandidates, targetFamiliar);
    pushFromPool(relatedCandidates, targetRelated);
    const targetDiscovery = Math.max(
      4,
      totalDesired - targetFamiliar - targetRelated,
    );
    pushFromPool(discoveryCandidates, targetDiscovery);

    const remainingNonFav = [
      ...familiarCandidates,
      ...relatedCandidates,
      ...discoveryCandidates,
    ]
      .filter((entry) => !merged.includes(entry.track))
      .sort((first, second) => second.score - first.score);

    pushFromPool(remainingNonFav, 0);

    const excludeFavorites = options?.excludeFavorites ?? false;
    const maxFavoriteRatio = options?.maxFavoriteRatio ?? 0.1;
    if (
      favoriteOverflowCandidates.length > 0 &&
      (!excludeFavorites || merged.length < 5)
    ) {
      const favoriteCap =
        merged.length === 0
          ? favoriteOverflowCandidates.length
          : excludeFavorites
            ? Math.max(1, 5 - merged.length)
            : Math.min(
                2,
                Math.max(1, Math.floor(merged.length * maxFavoriteRatio)),
              );
      pushFromPool(favoriteOverflowCandidates, favoriteCap);
    }

    return this.interleave(merged, seed, favTrackIdSet, favTrackSignatureSet);
  }

  private interleave(
    tracks: Track[],
    seed: number = 0,
    favTrackIdSet: Set<string> = new Set(),
    favTrackSignatureSet: Set<string> = new Set(),
  ): Track[] {
    if (tracks.length <= 4) {
      return tracks;
    }

    const isSavedFavorite = (track: Track): boolean => {
      const trackId = track.source?.id?.toLowerCase().trim();
      if (trackId && favTrackIdSet.has(trackId)) {
        return true;
      }
      const signature = normalizeTrackSignature(track);
      return Boolean(signature && favTrackSignatureSet.has(signature));
    };

    const freshTracks = tracks.filter((track) => !isSavedFavorite(track));
    const favoriteTracks = tracks.filter((track) => isSavedFavorite(track));
    const orderedSource =
      freshTracks.length >= 6 ? [...freshTracks, ...favoriteTracks] : tracks;

    const result: Track[] = [];
    const byArtist = new Map<string, Track[]>();

    for (const track of orderedSource) {
      const artist =
        normalizeArtistKey(track.artists?.[0]?.name || 'unknown') || 'unknown';
      if (!byArtist.has(artist)) {
        byArtist.set(artist, []);
      }
      byArtist.get(artist)!.push(track);
    }

    const queues = Array.from(byArtist.values());

    let queueIndex = seed > 0 ? seed % Math.max(1, queues.length) : 0;
    while (result.length < orderedSource.length) {
      let added = false;
      const startIndex = queueIndex;
      do {
        const queue = queues[queueIndex % queues.length];
        if (queue && queue.length > 0) {
          result.push(queue.shift()!);
          added = true;
        }
        queueIndex = (queueIndex + 1) % queues.length;
      } while (!added && queueIndex !== startIndex);

      if (!added) {
        break;
      }
    }

    const maxPerArtistInTop10 = byArtist.size >= 6 ? 1 : 2;
    const top10ArtistCounts = new Map<string, number>();
    const top10: Track[] = [];
    const overflow: Track[] = [];

    for (const track of result) {
      const artist =
        normalizeArtistKey(track.artists?.[0]?.name || 'unknown') || 'unknown';
      const count = top10ArtistCounts.get(artist) ?? 0;
      if (
        top10.length < 10 &&
        count < maxPerArtistInTop10 &&
        !(freshTracks.length >= 10 && isSavedFavorite(track))
      ) {
        top10ArtistCounts.set(artist, count + 1);
        top10.push(track);
      } else {
        overflow.push(track);
      }
    }

    return [...top10, ...overflow];
  }
}

export const personalizationEngine = PersonalizationEngine.getInstance();
