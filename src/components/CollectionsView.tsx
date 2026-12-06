import { useCallback, useMemo, useState } from 'react';
import type { MouseEvent } from 'react';
import { ArrowLeft, Check, ChevronRight, Download, Pencil, Plus, Trash2, X } from 'lucide-react';
import { GameCover } from './GameCover';
import { LibraryCard } from './LibraryCard';
import { LibraryGameRail } from './LibraryGameRail';
import { AutoCollectionsSection } from './AutoCollectionsSection';
import { CollectionMenu, menuPosition, type CollectionMenuState } from './CollectionMenu';
import { SteamCollectionsImport } from './SteamCollectionsImport';
import { useAutoCollections } from '../hooks/useAutoCollections';
import { COLLECTION_GROUPS, collectionDisplayName, collectionGroupOf, type CollectionGroup } from '../lib/collectionGroups';
import { useI18n } from '../i18n';
import type { Game, GameCollection } from '../types/steam';

type Completion = { percent: number; unlocked: number; total: number };
type CollectionsSection = 'mine' | 'franchises' | 'companies';

interface CollectionsViewProps {
  games: Game[];
  completionMap: Map<number, Completion>;
  collections: GameCollection[];
  collectionsOf: Record<string, number[]>;
  onCreate: (name: string, gameIds?: string[]) => void;
  onRename: (id: number, name: string) => void;
  onDelete: (id: number) => void;
  onToggle: (appid: string, collectionId: number, member: boolean) => void;
  onImportSteam: (mode: 'merge' | 'replace') => Promise<{ created: number; added: number }>;
  showGameRail?: boolean;
}

export function CollectionsView({ games, completionMap, collections, collectionsOf, onCreate, onRename, onDelete, onToggle, onImportSteam, showGameRail = true }: CollectionsViewProps) {
  const { t, plural } = useI18n();
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [contextMenu, setContextMenu] = useState<CollectionMenuState | null>(null);
  const [section, setSection] = useState<CollectionsSection>('mine');
  const [importing, setImporting] = useState(false);
  const auto = useAutoCollections();
  const closeMenu = useCallback(() => setContextMenu(null), []);

  const byCollection = useMemo(() => {
    const map = new Map<number, Game[]>();
    for (const game of games) {
      for (const collectionId of collectionsOf[String(game.appid)] ?? []) {
        const members = map.get(collectionId) ?? [];
        members.push(game);
        map.set(collectionId, members);
      }
    }
    return map;
  }, [games, collectionsOf]);

  /* Grouped by name prefix (Steam convention); inside a group, the bigger collections come first. */
  const grouped = useMemo(() => {
    const groups = new Map<CollectionGroup, GameCollection[]>(COLLECTION_GROUPS.map((group) => [group, []]));
    for (const collection of collections) groups.get(collectionGroupOf(collection.name))!.push(collection);
    for (const list of groups.values()) {
      list.sort((a, b) => (byCollection.get(b.id)?.length ?? 0) - (byCollection.get(a.id)?.length ?? 0)
        || collectionDisplayName(a.name).localeCompare(collectionDisplayName(b.name), undefined, { sensitivity: 'base' }));
    }
    return COLLECTION_GROUPS.map((group) => ({ group, list: groups.get(group)! })).filter((entry) => entry.list.length > 0);
  }, [collections, byCollection]);

  function averagePercent(list: Game[]): number {
    const percents = list.map((game) => completionMap.get(game.appid)?.percent).filter((percent): percent is number => percent !== undefined);
    return percents.length === 0 ? 0 : Math.round(percents.reduce((sum, percent) => sum + percent, 0) / percents.length);
  }

  function submitCreate() {
    const name = newName.trim();
    if (!name) return;
    onCreate(name);
    setNewName('');
  }

  function submitRename(id: number) {
    const name = editName.trim();
    if (name) onRename(id, name);
    setEditingId(null);
  }

  function openContextMenu(event: MouseEvent, game: Game) {
    event.preventDefault();
    setContextMenu({ game, ...menuPosition(event.clientX, event.clientY) });
  }

  const selectedCollection = collections.find((collection) => collection.id === selectedId);
  const selectedGames = selectedCollection ? byCollection.get(selectedCollection.id) ?? [] : [];

  function renderCard(collection: GameCollection) {
    const members = byCollection.get(collection.id) ?? [];
    return (
      <button key={collection.id} onClick={() => setSelectedId(collection.id)} className="collection-card">
        <span className="flex w-full items-start gap-2">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[0.9375rem] font-semibold text-gray-100">{collectionDisplayName(collection.name)}</span>
            <span className="mt-1 block text-xs text-gray-500">{members.length > 0 ? t('collections.mine.summary', { games: plural('collections.gameCount', members.length), percent: averagePercent(members) }) : plural('collections.gameCount', members.length)}</span>
          </span>
          <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-gray-500" aria-hidden="true" />
        </span>
        <span className="collection-card-covers">
          {Array.from({ length: 4 }).map((_, i) => members[i]
            ? <GameCover key={members[i].appid} game={members[i]} portrait className="h-full w-full bg-glass-fill" imgClassName="object-cover" />
            : <span key={`empty-${i}`} className="grid place-items-center">{i === 0 && members.length === 0 ? <span className="font-display text-lg font-black text-gray-700" aria-hidden="true">全</span> : null}</span>)}
        </span>
      </button>
    );
  }

  const manualView = (
    <div className="lib-collections">
      {showGameRail && <LibraryGameRail games={games} collections={collections} collectionsOf={collectionsOf} onToggle={onToggle} />}

      <div className="min-w-0 flex-1">
        {selectedCollection ? (
          <section>
            <header className="mb-6 border-b border-gray-800 pb-4">
              <button onClick={() => setSelectedId(null)} className="mb-4 flex items-center gap-1.5 text-xs font-semibold text-gray-500 transition-colors hover:text-gray-200">
                <ArrowLeft className="h-4 w-4" /> {t('collections.mine.back')}
              </button>
              <div className="flex flex-wrap items-center gap-3">
                {editingId === selectedCollection.id ? (
                  <div className="flex items-center gap-1.5">
                    <input value={editName} autoFocus onChange={(event) => setEditName(event.target.value)}
                      onKeyDown={(event) => { if (event.key === 'Enter') submitRename(selectedCollection.id); if (event.key === 'Escape') setEditingId(null); }}
                      className="w-64 field !h-9 !text-lg font-semibold" />
                    <button onClick={() => submitRename(selectedCollection.id)} aria-label={t('collections.mine.saveName')} className="icon-btn text-zk-complete"><Check className="h-4 w-4" /></button>
                    <button onClick={() => setEditingId(null)} aria-label={t('collections.mine.cancelEdit')} className="icon-btn"><X className="h-4 w-4" /></button>
                  </div>
                ) : (
                  <div>
                    <span className="micro">{t(`collections.groups.${collectionGroupOf(selectedCollection.name)}`)}</span>
                    <h2 className="font-display text-2xl font-bold text-gray-100">{collectionDisplayName(selectedCollection.name)}</h2>
                  </div>
                )}
                <span className="text-sm text-gray-500">{plural('collections.gameCount', selectedGames.length)}</span>
                <span className="flex-1" />
                {editingId !== selectedCollection.id && <div className="flex items-center gap-1">
                  <button onClick={() => { setEditingId(selectedCollection.id); setEditName(selectedCollection.name); }} aria-label={t('collections.mine.rename')} className="icon-btn"><Pencil className="h-4 w-4" /></button>
                  <button onClick={() => { onDelete(selectedCollection.id); setSelectedId(null); }} aria-label={t('collections.mine.delete')} className="icon-btn hover:!text-zk-danger"><Trash2 className="h-4 w-4" /></button>
                </div>}
              </div>
            </header>
            {selectedGames.length > 0 ? (
              <div className="library-grid">
                {selectedGames.map((game) => <div key={game.appid} onContextMenu={(event) => openContextMenu(event, game)}><LibraryCard game={game} completion={completionMap.get(game.appid)} /></div>)}
              </div>
            ) : (
              <p className="py-12 text-sm text-gray-500">{t('collections.mine.emptyFiltered')}</p>
            )}
          </section>
        ) : (
          <div className="col-groups">
            <div className="col-toolbar">
              <form className="col-new" onSubmit={(event) => { event.preventDefault(); submitCreate(); }}>
                <label className="sr-only" htmlFor="new-collection-name">{t('collections.mine.newTitle')}</label>
                <Plus className="h-4 w-4 shrink-0 text-gray-500" aria-hidden="true" />
                <input id="new-collection-name" value={newName} onChange={(event) => setNewName(event.target.value)} placeholder={t('collections.mine.namePlaceholder')} className="field min-w-0 flex-1" />
                <button type="submit" disabled={!newName.trim()} className="btn btn-primary h-9 px-3 disabled:opacity-40">{t('collections.mine.create')}</button>
              </form>
              <button type="button" className="btn btn-secondary" aria-expanded={importing} onClick={() => setImporting((open) => !open)}>
                <Download size={15} aria-hidden="true" />{t('collections.mine.importSteam')}
              </button>
            </div>

            {importing && <SteamCollectionsImport onImport={onImportSteam} onClose={() => setImporting(false)} />}

            {collections.length === 0 && <p className="text-sm text-gray-500">{t('collections.mine.emptyList')}</p>}

            {grouped.length > 1 && (
              <nav className="col-jump" aria-label={t('collections.mine.groupsLabel')}>
                {grouped.map(({ group, list }) => (
                  <a key={group} href={`#col-${group}`}>{t(`collections.groups.${group}`)}<span className="count">{list.length}</span></a>
                ))}
              </nav>
            )}

            {grouped.map(({ group, list }) => (
              <section key={group} id={`col-${group}`} className="col-group" aria-labelledby={`col-${group}-title`}>
                <h3 id={`col-${group}-title`} className="col-group-title">
                  {t(`collections.groups.${group}`)}<span>{plural('collections.collectionCount', list.length)}</span>
                </h3>
                <div className="collections-grid">{list.map(renderCard)}</div>
              </section>
            ))}
          </div>
        )}
      </div>

      {contextMenu && (
        <CollectionMenu menu={contextMenu} collections={collections} memberIds={collectionsOf[String(contextMenu.game.appid)] ?? []}
          onToggle={onToggle} onClose={closeMenu} />
      )}
    </div>
  );

  const sections: { key: CollectionsSection; label: string; count: number }[] = [
    { key: 'mine', label: t('collections.tabs.mine'), count: collections.length },
    { key: 'franchises', label: t('collections.tabs.franchises'), count: auto.data.franchises.length },
    { key: 'companies', label: t('collections.tabs.companies'), count: auto.data.companies.length },
  ];

  return (
    <div className="space-y-4">
      <div className="subtabs border-b border-gray-800" role="group" aria-label={t('collections.tabs.label')}>
        {sections.map(({ key, label, count }) => (
          <button key={key} onClick={() => setSection(key)} className="subtab" aria-pressed={section === key}>
            {label}<span className="count">{count}</span>
          </button>
        ))}
      </div>
      {section === 'mine' && manualView}
      {section === 'franchises' && (
        <AutoCollectionsSection number="02" title={t('collections.tabs.franchises')} kind="franchise" collections={auto.data.franchises}
          games={games} completionMap={completionMap} loading={auto.loading} error={auto.error} />
      )}
      {section === 'companies' && (
        <AutoCollectionsSection number="03" title={t('collections.tabs.companies')} kind="company" collections={auto.data.companies}
          games={games} completionMap={completionMap} loading={auto.loading} error={auto.error} />
      )}
    </div>
  );
}
