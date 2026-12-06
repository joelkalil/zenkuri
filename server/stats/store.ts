/*
  Statistics and journal: database access (read-only, except journal notes).
  Everything is scoped to the given user.
*/

import { db, extractRarity, listGames, parseJson } from '../db';
import { achievementMediaUrl } from '../mediaPaths';
import type { Platform } from '../types';
import type { JournalMilestone, StatGame, StatUnlock } from './compute';

export function loadStatUnlocks(userId: number): StatUnlock[] {
  const rows = db.prepare(`
    select
      ua.unlock_time, ua.metadata_json as status_metadata_json,
      a.metadata_json as achievement_metadata_json, a.title as achievement_title,
      a.external_id as achievement_external_id, a.type, a.icon_url,
      g.id as game_id, g.title as game_title, g.platform, g.external_id as game_external_id
    from user_achievements ua
    join achievements a on a.id = ua.achievement_id
    join games g on g.id = a.game_id
    join user_games ug on ug.game_id = g.id and ug.user_id = ua.user_id
    where ua.user_id = ? and ua.achieved = 1 and ua.unlock_time > 0
    order by ua.unlock_time asc
  `).all(userId) as any[];

  return rows.map((row) => ({
    t: row.unlock_time,
    gameId: row.game_id,
    platform: row.platform as Platform,
    type: row.type || null,
    rarity: extractRarity(row.platform, parseJson(row.achievement_metadata_json, {}), parseJson(row.status_metadata_json, {})),
    title: row.achievement_title,
    icon: row.icon_url
      ? achievementMediaUrl(row.platform, row.game_external_id, row.game_title, row.achievement_external_id, row.achievement_title, false)
      : '',
  }));
}

export function loadStatGames(userId: number): StatGame[] {
  return listGames(userId).map((game) => ({
    id: game.id,
    title: game.name,
    platform: game.platform,
    playtimeMinutes: game.playtime_forever ?? 0,
    unlocked: game.completion.unlocked,
    total: game.completion.total,
  }));
}

export function loadJournalNotes(userId: number): Map<string, string> {
  const rows = db.prepare('select day, body from journal_notes where user_id = ?').all(userId) as Array<{ day: string; body: string }>;
  return new Map(rows.map((row) => [row.day, row.body]));
}

/** Writes (or clears, when `body` is blank) the note of one day. */
export function saveJournalNote(userId: number, day: string, body: string): string | null {
  const text = body.trim();
  if (!text) {
    db.prepare('delete from journal_notes where user_id = ? and day = ?').run(userId, day);
    return null;
  }
  db.prepare(`
    insert into journal_notes (user_id, day, body, updated_at) values (?, ?, ?, ?)
    on conflict(user_id, day) do update set body = excluded.body, updated_at = excluded.updated_at
  `).run(userId, day, text, new Date().toISOString());
  return text;
}

/** Dated plan milestones (date 'YYYY-MM-DD…') of the user's plan. */
export function loadPlanMilestones(userId: number): JournalMilestone[] {
  const rows = db.prepare(`
    select m.title, m.date from plan_milestones m
    join plans p on p.id = m.plan_id
    where p.user_id = ? and m.date is not null and m.date != ''
  `).all(userId) as Array<{ title: string; date: string }>;
  return rows
    .filter((row) => /^\d{4}-\d{2}-\d{2}/.test(row.date))
    .map((row) => ({ day: row.date.slice(0, 10), title: row.title }));
}
