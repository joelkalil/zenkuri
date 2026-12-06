import { useEffect, useMemo, useState } from 'react';
import { Download, X } from 'lucide-react';
import { fetchSteamLocalCollections, type SteamLocalCollections } from '../lib/api';
import { COLLECTION_GROUPS, collectionGroupOf } from '../lib/collectionGroups';
import { useI18n, useT } from '../i18n';
import { useErrorMessage } from '../i18n/useErrorMessage';

interface SteamCollectionsImportProps {
  onImport: (mode: 'merge' | 'replace') => Promise<{ created: number; added: number }>;
  onClose: () => void;
}

/**
  Preview and import of the collections saved by the local Steam client. The
  server reads the file and matches appids with the library; nothing is written
  until the user presses Import.
*/
export function SteamCollectionsImport({ onImport, onClose }: SteamCollectionsImportProps) {
  const t = useT('collections');
  const { formatDate } = useI18n();
  const describe = useErrorMessage();
  const [preview, setPreview] = useState<SteamLocalCollections | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ created: number; added: number } | null>(null);

  useEffect(() => {
    fetchSteamLocalCollections().then(setPreview).catch(setFailure);
  }, []);

  const usable = useMemo(() => preview?.collections.filter((collection) => collection.matched > 0) ?? [], [preview]);
  const skipped = (preview?.collections.length ?? 0) - usable.length;
  const byGroup = useMemo(() => COLLECTION_GROUPS.map((group) => ({
    group,
    count: usable.filter((collection) => collectionGroupOf(collection.name) === group).length,
  })).filter((entry) => entry.count > 0), [usable]);

  async function submit() {
    setBusy(true);
    setFailure(null);
    try {
      setResult(await onImport(mode));
    } catch (error) {
      setFailure(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="steam-import" aria-labelledby="steam-import-title">
      <header className="steam-import-head">
        <h3 id="steam-import-title"><Download size={15} aria-hidden="true" />{t('steam.title')}</h3>
        <button type="button" className="icon-btn" onClick={onClose} aria-label={t('steam.close')}><X className="h-4 w-4" /></button>
      </header>

      {!preview && !failure && <p className="text-sm text-gray-500">{t('steam.loading')}</p>}
      {failure ? <p role="alert" className="text-sm text-zk-danger">{t('steam.failed')}: {describe(failure)}</p> : null}
      {preview && !preview.found && <p className="text-sm text-gray-400">{t('steam.notFound')}</p>}

      {preview?.found && !result && (
        <>
          <p className="text-sm text-gray-300">
            {t('steam.found', {
              collections: t.plural('collectionCount', usable.length),
              date: preview.modifiedAt ? formatDate(Date.parse(preview.modifiedAt), { day: 'numeric', month: 'long', year: 'numeric' }) : '—',
            })}
          </p>
          {byGroup.length > 0 && (
            <ul className="steam-import-groups">
              {byGroup.map(({ group, count }) => <li key={group}><span>{t(`groups.${group}`)}</span><b>{count}</b></li>)}
            </ul>
          )}
          {(skipped > 0 || preview.dynamic.length > 0) && (
            <p className="text-xs text-gray-500">
              {skipped > 0 && t('steam.skipped', { count: skipped })}
              {skipped > 0 && preview.dynamic.length > 0 && ' '}
              {preview.dynamic.length > 0 && t('steam.dynamic', { names: preview.dynamic.join(', ') })}
            </p>
          )}

          <fieldset className="steam-import-modes">
            <legend className="micro">{t('steam.modeLabel')}</legend>
            {(['merge', 'replace'] as const).map((option) => (
              <label key={option} className="steam-import-mode" data-checked={mode === option}>
                <input type="radio" name="steam-import-mode" value={option} checked={mode === option} onChange={() => setMode(option)} />
                <span>
                  <strong>{t(`steam.${option}`)}</strong>
                  <small>{t(`steam.${option}Hint`)}</small>
                </span>
              </label>
            ))}
          </fieldset>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={mode === 'replace' ? 'btn btn-danger' : 'btn btn-primary'} disabled={busy || usable.length === 0} onClick={submit}>
              {busy ? t('steam.importing') : t('steam.submit')}
            </button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={onClose}>{t('steam.cancel')}</button>
          </div>
        </>
      )}

      {result && (
        <p role="status" className="text-sm text-gray-200">
          {t('steam.done', { created: t.plural('steam.created', result.created), added: t.plural('steam.added', result.added) })}
        </p>
      )}
    </section>
  );
}
