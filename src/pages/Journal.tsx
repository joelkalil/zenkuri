import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flag, NotebookPen, Play } from 'lucide-react';
import { fetchJournal, putJournalNoteApi } from '../lib/api';
import { PLATFORM_META } from '../lib/platforms';
import { useSteam } from '../context/SteamContext';
import { useBackdropArt } from '../context/BackdropContext';
import { GameCover } from '../components/GameCover';
import { Stamp } from '../components/Stamp';
import { useI18n, useT } from '../i18n';
import { useErrorMessage } from '../i18n/useErrorMessage';
import type { JournalDay } from '../types/stats';
import '../styles/diario.css';

function localToday(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

interface NoteEditorProps {
  day: string;
  note: string | null;
  label: string;
  onSaved: (day: string, note: string | null) => void;
}

function DayNote({ day, note, label, onSaved }: NoteEditorProps) {
  const t = useT('journal');
  const describe = useErrorMessage();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const res = await putJournalNoteApi(day, draft);
      onSaved(day, res.note);
      setEditing(false);
    } catch (failure) {
      setError(`${t('errors.save')}: ${describe(failure)}`);
    } finally {
      setSaving(false);
    }
  }

  if (!editing) {
    return note ? (
      <div className="jr-note">
        <p>{note}</p>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setDraft(note); setEditing(true); }}>{t('note.edit')}</button>
      </div>
    ) : (
      <button type="button" className="btn btn-ghost btn-sm jr-add" onClick={() => { setDraft(''); setEditing(true); }}>
        <NotebookPen size={14} aria-hidden="true" />{t('note.add')}
      </button>
    );
  }

  return (
    <div className="jr-note-form">
      <label className="sr-only" htmlFor={`note-${day}`}>{t('note.label', { day: label })}</label>
      <textarea
        id={`note-${day}`}
        className="field pe-textarea"
        rows={3}
        maxLength={4000}
        value={draft}
        placeholder={t('note.placeholder')}
        onChange={(event) => setDraft(event.target.value)}
        autoFocus
      />
      <div className="jr-note-actions">
        <button type="button" className="btn btn-primary btn-sm" disabled={saving} onClick={save}>{saving ? t('note.saving') : t('note.save')}</button>
        <button type="button" className="btn btn-ghost btn-sm" disabled={saving} onClick={() => setEditing(false)}>{t('note.cancel')}</button>
        {error && <span role="alert" className="jr-error">{error}</span>}
      </div>
    </div>
  );
}

export default function Journal() {
  const t = useT('journal');
  const { formatDate, formatNumber } = useI18n();
  const describe = useErrorMessage();
  const { games } = useSteam();
  const [days, setDays] = useState<JournalDay[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState<unknown>(null);
  const today = localToday();

  const gameById = useMemo(() => new Map(games.map((game) => [game.appid, game])), [games]);

  const load = useCallback((before: string | null) => {
    setLoading(true);
    fetchJournal(before, 14)
      .then((page) => {
        setDays((current) => (before ? [...current, ...page.days] : page.days));
        setCursor(page.nextBefore);
        setDone(page.nextBefore === null);
      })
      .catch(setFailure)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load(null);
  }, [load]);

  const latestGame = days.find((day) => day.games.length > 0)?.games[0];
  const latest = latestGame ? gameById.get(latestGame.gameId) : undefined;
  useBackdropArt(latest?.heroUrl || latest?.coverUrl || null);

  const dayLabel = (day: string) => formatDate(Date.parse(`${day}T12:00:00Z`), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

  function onSaved(day: string, note: string | null) {
    setDays((current) => {
      const exists = current.some((entry) => entry.day === day);
      if (!exists) {
        return [{ day, unlockCount: 0, games: [], completions: [], started: [], milestones: [], note }, ...current];
      }
      return current
        .map((entry) => (entry.day === day ? { ...entry, note } : entry))
        .filter((entry) => entry.note || entry.unlockCount || entry.milestones.length || entry.day === today);
    });
  }

  const showToday = !days.some((entry) => entry.day === today);

  return (
    <div className="page page-panels jr">
      <header className="page-head jr-head">
        <div>
          <span className="page-eyebrow">{t('eyebrow')}</span>
          <h1 className="page-title">{t('title')}</h1>
          <p className="page-desc">{t('description')}</p>
        </div>
      </header>

      {failure ? <p role="alert" className="text-sm text-zk-danger">{t('errors.load')}: {describe(failure)}</p> : null}

      {showToday && !loading && !failure && (
        <article className="jr-day" aria-label={t('today')}>
          <header className="jr-day-head">
            <h2>{t('today')}</h2>
            <span className="jr-day-sub">{t('todayEmpty')}</span>
          </header>
          <DayNote day={today} note={null} label={dayLabel(today)} onSaved={onSaved} />
        </article>
      )}

      {days.map((entry) => (
        <article key={entry.day} className="jr-day" aria-labelledby={`jr-${entry.day}`}>
          <header className="jr-day-head">
            <h2 id={`jr-${entry.day}`}>{entry.day === today ? t('today') : dayLabel(entry.day)}</h2>
            {entry.unlockCount > 0 && <span className="jr-day-sub">{t.plural('unlocks', entry.unlockCount)}</span>}
          </header>

          {(entry.completions.length > 0 || entry.started.length > 0 || entry.milestones.length > 0) && (
            <ul className="jr-events">
              {entry.completions.map((c) => (
                <li key={`c-${c.gameId}-${c.kind}`} className="jr-event" data-kind={c.kind}>
                  <Stamp kind={c.kind === 'platinum' ? 'platina' : '100'} size={24} seed={c.gameId} />
                  <Link to={`/game/${c.gameId}`}>{c.gameName}</Link>
                  <span className="jr-tag">{c.kind === 'platinum' ? t('platinum') : t('perfect')}</span>
                </li>
              ))}
              {entry.started.map((s) => (
                <li key={`s-${s.gameId}`} className="jr-event" data-kind="started">
                  <Play size={14} aria-hidden="true" />
                  <span className="jr-tag">{t('started')}</span>
                  <Link to={`/game/${s.gameId}`}>{s.gameName}</Link>
                </li>
              ))}
              {entry.milestones.map((m) => (
                <li key={`m-${m}`} className="jr-event" data-kind="milestone">
                  <Flag size={14} aria-hidden="true" />
                  <span className="jr-tag">{t('milestone')}</span>
                  <Link to="/plano">{m}</Link>
                </li>
              ))}
            </ul>
          )}

          {entry.games.length > 0 && (
            <ul className="jr-games">
              {entry.games.map((group) => {
                const game = gameById.get(group.gameId);
                return (
                  <li key={group.gameId} className="jr-game">
                    <Link to={`/game/${group.gameId}`} className="jr-game-cover" tabIndex={-1} aria-hidden="true">
                      {game ? <GameCover game={game} portrait className="h-full w-full" imgClassName="object-cover" /> : null}
                    </Link>
                    <div className="min-w-0">
                      <div className="jr-game-head">
                        <Link to={`/game/${group.gameId}`} className="jr-game-name">{group.gameName}</Link>
                        <span className="jr-game-meta"><img src={PLATFORM_META[group.platform].logo} alt="" />{t.plural('unlocks', group.count)}</span>
                      </div>
                      <ul className="jr-items">
                        {group.items.map((item) => (
                          <li key={`${item.t}-${item.title}`} title={item.rarity !== null ? `${item.title} · ${formatNumber(item.rarity, { maximumFractionDigits: 1 })}%` : item.title}>
                            {item.icon ? <img src={item.icon} alt="" loading="lazy" /> : <span className="jr-item-ph" />}
                            <span className="jr-item-name">{item.title}</span>
                          </li>
                        ))}
                        {group.count > group.items.length && <li className="jr-more">{t('more', { count: formatNumber(group.count - group.items.length) })}</li>}
                      </ul>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <DayNote day={entry.day} note={entry.note} label={dayLabel(entry.day)} onSaved={onSaved} />
        </article>
      ))}

      {!loading && days.length === 0 && !failure && <p className="lede">{t('empty')}</p>}

      <div className="on-stage jr-foot">
        {loading ? (
          <span className="block h-24 w-full rounded-2xl bg-glass-fill motion-safe:animate-pulse" aria-hidden="true" />
        ) : done ? (
          days.length > 0 && <p className="jr-end">{t('end')}</p>
        ) : (
          <button type="button" className="btn btn-secondary" onClick={() => load(cursor)}>{t('loadMore')}</button>
        )}
      </div>
    </div>
  );
}
