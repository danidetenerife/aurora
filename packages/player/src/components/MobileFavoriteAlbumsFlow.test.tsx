import { QueryClient } from '@tanstack/react-query';
import { createMemoryHistory, createRouter } from '@tanstack/react-router';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, vi } from 'vitest';

import type { Track } from '@aurora/model';

import App from '../App';
import { routeTree } from '../routeTree.gen';
import * as universalStore from '../services/universalStore';
import { useAccountModalStore } from '../stores/accountModalStore';
import { useFavoritesStore } from '../stores/favoritesStore';
import { useMobilePlayerStore } from '../stores/mobilePlayerStore';
import { createTrack } from '../test/fixtures/favorites';
import { resetInMemoryTauriStore } from '../test/utils/inMemoryTauriStore';

describe('Mobile favorite albums flow', () => {
  beforeEach(() => {
    cleanup();
    resetInMemoryTauriStore();
    useAccountModalStore.setState({ isOpen: false });
    useMobilePlayerStore.setState({ activeContextTrack: null });
    useFavoritesStore.setState({
      tracks: [],
      albums: [],
      artists: [],
      loaded: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('navigates to favorite albums from MobileAccountSheet and closes the sheet', async () => {
    const user = userEvent.setup();
    const history = createMemoryHistory({ initialEntries: ['/dashboard'] });
    const router = createRouter({ routeTree, history });
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(<App routerProp={router} queryClientProp={queryClient} />);
    await screen.findByTestId('dashboard-view');

    useAccountModalStore.getState().open();
    const albumsButton = await screen.findByTestId(
      'account-sheet-favorite-albums',
    );
    await user.click(albumsButton);

    await screen.findByTestId('favorite-albums-view');
    expect(useAccountModalStore.getState().isOpen).toBe(false);
  });

  it('adds and removes album from favorites via MobileTrackContextMenuSheet with track fallback metadata', async () => {
    const user = userEvent.setup();
    vi.spyOn(universalStore, 'isCapacitorEnvironment').mockReturnValue(true);

    const history = createMemoryHistory({ initialEntries: ['/dashboard'] });
    const router = createRouter({ routeTree, history });
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const baseTrack = createTrack('youtube', 'track-100');
    const trackWithMinimalAlbum: Track = {
      ...baseTrack,
      artists: [
        {
          name: 'Fallback Artist',
          source: { provider: 'youtube', id: 'artist-100' },
        },
      ],
      artwork: {
        items: [
          {
            url: 'https://example.com/track-cover.jpg',
            width: 300,
            height: 300,
          },
        ],
      },
      album: {
        title: 'Album Without Extras',
        source: { provider: 'youtube', id: 'album-100' },
        artists: [],
        artwork: { items: [] },
      },
    };

    render(<App routerProp={router} queryClientProp={queryClient} />);
    await screen.findByTestId('dashboard-view');

    useMobilePlayerStore.getState().openContextMenu(trackWithMinimalAlbum);

    const favoriteAlbumButton = await screen.findByTestId(
      'mobile-sheet-toggle-favorite-album',
    );
    expect(favoriteAlbumButton).toHaveTextContent(/album/i);
    await user.click(favoriteAlbumButton);

    const savedAlbums = useFavoritesStore.getState().albums;
    expect(savedAlbums).toHaveLength(1);
    expect(savedAlbums[0].ref.title).toBe('Album Without Extras');
    expect(savedAlbums[0].ref.artists[0].name).toBe('Fallback Artist');
    expect(savedAlbums[0].ref.artwork.items[0].url).toBe(
      'https://example.com/track-cover.jpg',
    );

    useMobilePlayerStore.getState().openContextMenu(trackWithMinimalAlbum);
    const removeAlbumButton = await screen.findByTestId(
      'mobile-sheet-toggle-favorite-album',
    );
    await user.click(removeAlbumButton);

    expect(useFavoritesStore.getState().albums).toHaveLength(0);
  });
});
