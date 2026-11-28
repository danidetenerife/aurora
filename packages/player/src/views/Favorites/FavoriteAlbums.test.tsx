import { createMemoryHistory, createRouter } from '@tanstack/react-router';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, vi } from 'vitest';

import App from '../../App';
import { routeTree } from '../../routeTree.gen';
import * as universalStore from '../../services/universalStore';
import { useFavoritesStore } from '../../stores/favoritesStore';
import { createAlbumRef } from '../../test/fixtures/favorites';
import { resetInMemoryTauriStore } from '../../test/utils/inMemoryTauriStore';

const renderAtRoute = async (route: string) => {
  const history = createMemoryHistory({ initialEntries: [route] });
  const router = createRouter({ routeTree, history });
  const component = render(<App routerProp={router} />);
  await screen.findByTestId('favorite-albums-view');
  return component;
};

describe('FavoriteAlbums view', () => {
  beforeEach(() => {
    resetInMemoryTauriStore();
    useFavoritesStore.setState({
      tracks: [],
      albums: [],
      artists: [],
      loaded: true,
    });
  });

  it('(Snapshot) renders empty state', async () => {
    const { getByTestId } = await renderAtRoute('/favorites/albums');
    expect(getByTestId('player-workspace-main')).toMatchSnapshot();
  });

  it('(Snapshot) renders with albums', async () => {
    useFavoritesStore.setState({
      albums: [
        {
          ref: createAlbumRef('musicbrainz', 'album-1'),
          addedAtIso: '2026-01-15T10:00:00.000Z',
        },
        {
          ref: createAlbumRef('musicbrainz', 'album-2'),
          addedAtIso: '2026-01-14T10:00:00.000Z',
        },
      ],
      loaded: true,
    });

    const { getByTestId } = await renderAtRoute('/favorites/albums');
    expect(getByTestId('player-workspace-main')).toMatchSnapshot();
  });

  it('shows empty state when no favorite albums', async () => {
    await renderAtRoute('/favorites/albums');

    expect(screen.getByTestId('empty-state')).toBeInTheDocument();
    expect(screen.getByText('No favorite albums yet')).toBeInTheDocument();
  });

  it('renders album cards when favorites exist', async () => {
    useFavoritesStore.setState({
      albums: [
        {
          ref: createAlbumRef('musicbrainz', 'album-1'),
          addedAtIso: '2026-01-15T10:00:00.000Z',
        },
        {
          ref: createAlbumRef('musicbrainz', 'album-2'),
          addedAtIso: '2026-01-14T10:00:00.000Z',
        },
      ],
      loaded: true,
    });

    await renderAtRoute('/favorites/albums');

    expect(screen.queryByTestId('empty-state')).not.toBeInTheDocument();
    const cards = screen.getAllByTestId('card');
    expect(cards).toHaveLength(2);
  });

  it('sorts albums by addedAtIso descending (most recent first)', async () => {
    const olderAlbum = createAlbumRef('musicbrainz', 'older');
    olderAlbum.title = 'Older Album';
    const newerAlbum = createAlbumRef('musicbrainz', 'newer');
    newerAlbum.title = 'Newer Album';

    useFavoritesStore.setState({
      albums: [
        { ref: olderAlbum, addedAtIso: '2026-01-10T10:00:00.000Z' },
        { ref: newerAlbum, addedAtIso: '2026-01-15T10:00:00.000Z' },
      ],
      loaded: true,
    });

    await renderAtRoute('/favorites/albums');

    const cards = screen.getAllByTestId('card');
    expect(cards[0]).toHaveTextContent('Newer Album');
    expect(cards[1]).toHaveTextContent('Older Album');
  });

  it('navigates to album detail page when card is clicked', async () => {
    const user = userEvent.setup();
    const album = createAlbumRef('test-provider', 'test-album-id');
    album.title = 'Test Album';

    useFavoritesStore.setState({
      albums: [{ ref: album, addedAtIso: '2026-01-15T10:00:00.000Z' }],
      loaded: true,
    });

    await renderAtRoute('/favorites/albums');

    const card = screen.getByTestId('card');
    await user.click(card);

    await screen.findByTestId('album-view');
  });
});

describe('FavoriteAlbums mobile view', () => {
  beforeEach(() => {
    cleanup();
    resetInMemoryTauriStore();
    vi.spyOn(universalStore, 'isCapacitorEnvironment').mockReturnValue(true);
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

  it('shows mobile favorites tabs and switches between tracks, albums, and artists', async () => {
    const user = userEvent.setup();
    await renderAtRoute('/favorites/albums');

    expect(screen.getByTestId('mobile-favorites-tabs')).toBeInTheDocument();
    expect(screen.getByTestId('mobile-favorites-tab-albums')).toHaveAttribute(
      'aria-selected',
      'true',
    );

    await user.click(screen.getByTestId('mobile-favorites-tab-tracks'));
    await screen.findByTestId('favorite-tracks-view');
    expect(screen.getByTestId('mobile-favorites-tab-tracks')).toHaveAttribute(
      'aria-selected',
      'true',
    );

    await user.click(screen.getByTestId('mobile-favorites-tab-artists'));
    await screen.findByTestId('favorite-artists-view');
    expect(screen.getByTestId('mobile-favorites-tab-artists')).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('renders mobile rows, removes favorite without navigating, and opens album on row click', async () => {
    const user = userEvent.setup();
    const firstAlbum = createAlbumRef('test-provider', 'album-1');
    firstAlbum.title = 'First Album';
    const secondAlbum = createAlbumRef('test-provider', 'album-2');
    secondAlbum.title = 'Second Album';

    useFavoritesStore.setState({
      albums: [
        { ref: firstAlbum, addedAtIso: '2026-01-15T10:00:00.000Z' },
        { ref: secondAlbum, addedAtIso: '2026-01-14T10:00:00.000Z' },
      ],
      loaded: true,
    });

    await renderAtRoute('/favorites/albums');

    const rows = screen.getAllByTestId('mobile-favorite-album-row');
    expect(rows).toHaveLength(2);

    const toggleButtons = screen.getAllByTestId('favorite-album-toggle-button');
    await user.click(toggleButtons[0]);

    expect(useFavoritesStore.getState().albums).toHaveLength(1);
    expect(screen.getByTestId('favorite-albums-view')).toBeInTheDocument();

    await user.click(screen.getByText('Second Album'));
    await screen.findByTestId('album-view');
  });
});
