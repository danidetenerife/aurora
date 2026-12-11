import i18n, { type BackendModule, type ReadCallback } from 'i18next';
import { initReactI18next } from 'react-i18next';

import en_US from './locales/en_US.json';
import es_ES from './locales/es_ES.json';

type LocaleBundle = Record<string, Record<string, unknown>>;

const LAZY_LOCALE_LOADERS: Record<
  string,
  () => Promise<{ default: LocaleBundle }>
> = {
  de_DE: () => import('./locales/de_DE.json'),
  fr_FR: () => import('./locales/fr_FR.json'),
  it_IT: () => import('./locales/it_IT.json'),
  ja_JP: () => import('./locales/ja_JP.json'),
  pl_PL: () => import('./locales/pl_PL.json'),
  pt_BR: () => import('./locales/pt_BR.json'),
  ru_RU: () => import('./locales/ru_RU.json'),
  zh_CN: () => import('./locales/zh_CN.json'),
};

const loadedLocaleBundles = new Map<string, Promise<LocaleBundle | null>>();

const loadLocaleBundle = (language: string): Promise<LocaleBundle | null> => {
  const existing = loadedLocaleBundles.get(language);
  if (existing) {
    return existing;
  }
  const loader = LAZY_LOCALE_LOADERS[language];
  if (!loader) {
    return Promise.resolve(null);
  }
  const pending = loader()
    .then((mod) => mod.default)
    .catch(() => null);
  loadedLocaleBundles.set(language, pending);
  return pending;
};

const lazyLocaleBackend: BackendModule = {
  type: 'backend',
  init: () => undefined,
  read: (language: string, namespace: string, callback: ReadCallback) => {
    void loadLocaleBundle(language).then((bundle) => {
      if (!bundle) {
        callback(null, {});
        return;
      }
      callback(null, bundle[namespace] ?? {});
    });
  },
};

export const resources = {
  en_US,
  es_ES,
} as const;

i18n
  .use(lazyLocaleBackend)
  .use(initReactI18next)
  .init({
    showSupportNotice: false,
    resources,
    partialBundledLanguages: true,
    lng: 'en_US',
    fallbackLng: 'en_US',
    defaultNS: 'common',
    ns: Object.keys(en_US),
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
  });

export default i18n;
