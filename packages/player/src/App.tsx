import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createHashHistory,
  createRouter,
  Navigate,
  RouterProvider,
} from '@tanstack/react-router';
import { FC } from 'react';
import { I18nextProvider } from 'react-i18next';

import { i18n } from '@aurora/i18n';
import { Platform, PlatformProvider } from '@aurora/ui';

import { routeTree } from './routeTree.gen';
import { isGoogleTVEnvironment } from './services/tvDetection';
import { isTauriEnvironment } from './services/universalStore';

const history = isTauriEnvironment() ? undefined : createHashHistory();
const router = createRouter({
  routeTree,
  history,
  defaultPreload: 'intent',
  defaultNotFoundComponent: () => <Navigate to="/dashboard" />,
});
const QUERY_STALE_TIME_MS = 5 * 60 * 1000;
const QUERY_GC_TIME_MS = 30 * 60 * 1000;
const IS_TEST_ENV = process.env.NODE_ENV === 'test';

export const defaultQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: IS_TEST_ENV ? 0 : QUERY_STALE_TIME_MS,
      gcTime: IS_TEST_ENV ? 0 : QUERY_GC_TIME_MS,
      refetchOnWindowFocus: false,
      retry: IS_TEST_ENV ? false : 1,
    },
  },
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

type AppProps = {
  routerProp?: typeof router;
  queryClientProp?: QueryClient;
};

const getAppPlatform = (): Platform => {
  if (process.env.NODE_ENV === 'test') {
    return 'linux';
  }
  if (isGoogleTVEnvironment()) {
    return 'tv';
  }
  return isTauriEnvironment() ? 'windows' : 'linux';
};

const App: FC<AppProps> = ({ routerProp, queryClientProp }) => {
  return (
    <PlatformProvider platform={getAppPlatform()}>
      <I18nextProvider i18n={i18n}>
        <QueryClientProvider client={queryClientProp ?? defaultQueryClient}>
          <RouterProvider router={routerProp ?? router} />
        </QueryClientProvider>
      </I18nextProvider>
    </PlatformProvider>
  );
};

export default App;
