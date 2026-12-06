import { useEffect, useMemo, useState } from 'react';
import { Check, FolderInput, Search } from 'lucide-react';
import { useT } from '../i18n';
import { collectionDisplayName } from '../lib/collectionGroups';
import type { Game, GameCollection } from '../types/steam';

export interface CollectionMenuState {
  game: Game;
  x: number;
  y: number;
}

interface CollectionMenuProps {
  menu: CollectionMenuState;
  collections: GameCollection[];
  memberIds: number[];
  onToggle: (appid: string, collectionId: number, member: boolean) => void;
  onClose: () => void;
}

/** Position for a menu opened at the pointer, kept inside the viewport. */
export function menuPosition(clientX: number, clientY: number) {
  return { x: Math.min(clientX, window.innerWidth - 264), y: Math.min(clientY, window.innerHeight - 440) };
}

/**
  Right-click menu with every collection as a checkbox: a game can be in many
  collections, so the menu stays open while toggling. A filter field keeps
  long lists (100+ collections imported from Steam) usable.
*/
export function CollectionMenu({ menu, collections, memberIds, onToggle, onClose }: CollectionMenuProps) {
  const t = useT('collections');
  const [query, setQuery] = useState('');

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    window.addEventListener('click', onClose);
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('click', onClose);
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [onClose]);

  const visible = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    const members = new Set(memberIds);
    return collections
      .filter((collection) => !needle || collection.name.toLocaleLowerCase().includes(needle))
      // Current collections first, then by display name.
      .sort((a, b) => Number(members.has(b.id)) - Number(members.has(a.id))
        || collectionDisplayName(a.name).localeCompare(collectionDisplayName(b.name), undefined, { sensitivity: 'base' }));
  }, [collections, memberIds, query]);

  const appid = String(menu.game.appid);

  return (
    <div role="menu" aria-label={t('menu.label', { name: menu.game.name })} onClick={(event) => event.stopPropagation()}
      className="lib-menu" style={{ left: menu.x, top: menu.y }}>
      <div className="lib-menu-head">
        <p className="truncate text-xs font-semibold text-gray-100">{menu.game.name}</p>
        <p className="micro mt-0.5">{t('menu.add')}</p>
      </div>
      {collections.length > 8 && (
        <label className="search-pill mx-2 mt-2">
          <Search size={13} aria-hidden="true" />
          <span className="sr-only">{t('menu.filterLabel')}</span>
          <input value={query} autoFocus onChange={(event) => setQuery(event.target.value)} placeholder={t('menu.filter')} />
        </label>
      )}
      <div className="max-h-72 overflow-y-auto py-1">
        {visible.map((collection) => {
          const checked = memberIds.includes(collection.id);
          return (
            <button key={collection.id} type="button" role="menuitemcheckbox" aria-checked={checked}
              onClick={() => onToggle(appid, collection.id, !checked)}>
              <FolderInput className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">{collection.name}</span>
              {checked && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
          );
        })}
        {visible.length === 0 && <p className="px-3 py-2 text-xs text-gray-500">{t('menu.none')}</p>}
      </div>
    </div>
  );
}
