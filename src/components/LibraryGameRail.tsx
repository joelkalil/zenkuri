import { useCallback, useMemo, useState } from 'react';
import type { MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { GameCover } from './GameCover';
import { CollectionMenu, menuPosition, type CollectionMenuState } from './CollectionMenu';
import { collectionDisplayName } from '../lib/collectionGroups';
import { useT } from '../i18n';
import type { Game, GameCollection } from '../types/steam';

interface LibraryGameRailProps {
  games: Game[];
  collections: GameCollection[];
  collectionsOf: Record<string, number[]>;
  onToggle: (appid: string, collectionId: number, member: boolean) => void;
}

/** Compact game list for organizing into collections (right-click opens the collection menu). */
export function LibraryGameRail({ games, collections, collectionsOf, onToggle }: LibraryGameRailProps) {
  const t = useT('collections');
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [contextMenu, setContextMenu] = useState<CollectionMenuState | null>(null);
  const closeMenu = useCallback(() => setContextMenu(null), []);
  const nameById = useMemo(() => new Map(collections.map((collection) => [collection.id, collectionDisplayName(collection.name)])), [collections]);
  const visibleGames = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return query ? games.filter((game) => game.name.toLocaleLowerCase().includes(query)) : games;
  }, [games, search]);

  function openContextMenu(event: MouseEvent, game: Game) {
    event.preventDefault();
    setContextMenu({ game, ...menuPosition(event.clientX, event.clientY) });
  }

  return (
    <>
      <aside className="lib-rail" aria-label={t('rail.label')}>
        <div className="lib-rail-head">
          <p className="micro mb-2">{t('rail.hint')}</p>
          <label className="search-pill"><Search size={14} aria-hidden="true" /><span className="sr-only">{t('rail.filterLabel')}</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('rail.filterPlaceholder')} />
          </label>
        </div>
        <div className="lib-rail-list">
          {visibleGames.map((game) => {
            const names = (collectionsOf[String(game.appid)] ?? []).map((id) => nameById.get(id)).filter((name): name is string => Boolean(name));
            const label = names.join(', ');
            return (
              <button key={game.appid} className="lib-rail-item" onClick={() => navigate(`/game/${game.appid}`)} onContextMenu={(event) => openContextMenu(event, game)}>
                <GameCover game={game} className="h-6 w-6 shrink-0 rounded-sm bg-glass-fill" imgClassName="object-cover" />
                <span>{game.name}</span>
                {names.length > 0 && <i className="lib-dot" title={label} aria-label={t('rail.collectionOf', { name: label })} />}
              </button>
            );
          })}
        </div>
      </aside>

      {contextMenu && (
        <CollectionMenu menu={contextMenu} collections={collections} memberIds={collectionsOf[String(contextMenu.game.appid)] ?? []}
          onToggle={onToggle} onClose={closeMenu} />
      )}
    </>
  );
}
