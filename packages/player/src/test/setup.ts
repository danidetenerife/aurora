import '@testing-library/jest-dom';

import path from 'node:path';
import { Settings } from 'luxon';
import { vi } from 'vitest';

import { setupDomMocks } from '@aurora/ui';

process.env.NODE_ENV = 'test';
process.env.TZ = 'UTC';
Settings.defaultLocale = 'en-US';

setupDomMocks();
(window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};

if (
  typeof globalThis.localStorage === 'undefined' ||
  typeof globalThis.localStorage.setItem !== 'function'
) {
  const storageMap = new Map<string, string>();
  const memoryStorage: Storage = {
    get length() {
      return storageMap.size;
    },
    clear: () => storageMap.clear(),
    getItem: (key: string) => storageMap.get(String(key)) ?? null,
    key: (index: number) => Array.from(storageMap.keys())[index] ?? null,
    removeItem: (key: string) => {
      storageMap.delete(String(key));
    },
    setItem: (key: string, value: string) => {
      storageMap.set(String(key), String(value));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: memoryStorage,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(window, 'localStorage', {
    value: memoryStorage,
    configurable: true,
    writable: true,
  });
}

// Silences react's pointless warning spam
// give it a rest already
const originalError = console.error;
console.error = (...args) => {
  if (args[0]?.includes?.('was not wrapped in act')) {
    return;
  }
  originalError(...args);
};

vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: async () => '/home/user/.local/share/org.aurora.player',
  join: async (...parts: string[]) =>
    path.posix.join(...parts.map((part) => part.replace(/\\/g, '/'))),
  dirname: async (targetPath: string) =>
    path.posix.dirname(targetPath.replace(/\\/g, '/')),
  basename: async (targetPath: string, ext?: string) =>
    path.posix.basename(targetPath.replace(/\\/g, '/'), ext),
  extname: async (targetPath: string) =>
    path.posix.extname(targetPath.replace(/\\/g, '/')),
  isAbsolute: async (targetPath: string) =>
    path.posix.isAbsolute(targetPath.replace(/\\/g, '/')),
  resolve: async (...parts: string[]) =>
    path.posix.resolve(...parts.map((part) => part.replace(/\\/g, '/'))),
  normalize: async (targetPath: string) =>
    path.posix.normalize(targetPath.replace(/\\/g, '/')),
}));

vi.mock('esbuild-wasm', () => ({
  version: '0.28.0',
  initialize: () => Promise.resolve(),
  build: () =>
    Promise.resolve({
      outputFiles: [
        {
          text: 'module.exports = { default: {} };',
        },
      ],
    }),
}));

vi.mock('esbuild-wasm/esbuild.wasm?url', () => ({
  default: '/esbuild.wasm',
}));

vi.mock('@tauri-apps/plugin-os', () => ({
  platform: () => 'linux',
}));

vi.mock('@tauri-apps/api/window', () => ({
  getCurrentWindow: () => ({
    setDecorations: vi.fn(),
    setMinimizable: vi.fn(),
    minimize: vi.fn(),
    toggleMaximize: vi.fn(),
    close: vi.fn(),
    startDragging: vi.fn(),
    isMaximized: vi.fn().mockResolvedValue(false),
  }),
}));

vi.mock('@tauri-apps/plugin-dialog', () => ({
  open: () => Promise.resolve(undefined),
}));

vi.mock('@tauri-apps/plugin-log', () => ({
  warn: () => Promise.resolve(),
  debug: () => Promise.resolve(),
  trace: () => Promise.resolve(),
  info: () => Promise.resolve(),
  error: () => Promise.resolve(),
}));

vi.mock('@tauri-apps/plugin-store', async () => {
  const mod = await import('./utils/inMemoryTauriStore');
  return { LazyStore: mod.LazyStore };
});

vi.mock('uuid', async () => {
  const { mockUuid } = await import('./utils/mockUuid');
  return { v4: mockUuid.v4 };
});

vi.mock('motion/react', async (importOriginal) => {
  const mod = await importOriginal<typeof import('motion/react')>();

  // Ugly as shit cross-package import but importing @aurora/ui here causes tests to hang indefinitely
  const mockMod = await import('../../../ui/src/test/mockFramerMotion');
  const factory = mockMod.createFramerMotionMock;
  return factory(mod);
});

Object.defineProperty(window.HTMLMediaElement.prototype, 'play', {
  writable: true,
  value: vi.fn().mockImplementation(function (this: HTMLMediaElement) {
    Object.defineProperty(this, 'paused', { value: false, configurable: true });
    return Promise.resolve();
  }),
});

Object.defineProperty(window.HTMLMediaElement.prototype, 'pause', {
  writable: true,
  value: vi.fn().mockImplementation(function (this: HTMLMediaElement) {
    Object.defineProperty(this, 'paused', { value: true, configurable: true });
  }),
});

Object.defineProperty(window.HTMLMediaElement.prototype, 'load', {
  writable: true,
  value: vi.fn().mockImplementation(function (this: HTMLMediaElement) {
    Object.defineProperty(this, 'readyState', {
      value: 0,
      configurable: true,
    });
    Object.defineProperty(this, 'paused', { value: true, configurable: true });
  }),
});

Object.defineProperty(window.HTMLMediaElement.prototype, 'currentTime', {
  writable: true,
  value: 0,
});

Object.defineProperty(window.HTMLMediaElement.prototype, 'duration', {
  writable: true,
  value: 100,
});

Object.defineProperty(window.HTMLMediaElement.prototype, 'readyState', {
  writable: true,
  configurable: true,
  value: 0,
});

Object.defineProperty(window.HTMLMediaElement.prototype, 'paused', {
  writable: true,
  configurable: true,
  value: true,
});

const makeAudioContextMock = () => {
  const ctx = {
    currentTime: 0,
    resume: vi.fn(async () => undefined),
    close: vi.fn(async () => undefined),
    createMediaElementSource: () => ({
      connect: vi.fn(),
      disconnect: vi.fn(),
    }),
    createGain: () => ({
      connect: () => ctx,
      disconnect: vi.fn(),
      gain: {
        setValueAtTime: vi.fn(),
        linearRampToValueAtTime: vi.fn(),
      },
    }),
    destination: {
      connect: vi.fn(),
      disconnect: vi.fn(),
    },
  } as unknown as AudioContext;
  return ctx;
};

(globalThis as unknown as { AudioContext: unknown }).AudioContext = vi.fn(
  function () {
    return makeAudioContextMock();
  },
) as typeof AudioContext;
