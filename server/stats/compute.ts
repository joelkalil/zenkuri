/*
  Statistics and journal, computed in memory from the user's unlocks and
  games. Pure functions (no database), so they can be tested with fixtures.
  Every calendar bucket (day, month, weekday, hour) uses the caller's IANA
  time zone, sent by the browser.
*/

import type { Platform } from '../types';
import { RARITY_BANDS } from '../../src/types/stats';
import type { JournalDay, JournalMilestone, JournalPage, RarityBandId, StatsPayload, UnlockRef } from '../../src/types/stats';

export { RARITY_BANDS };
export type { JournalDay, JournalMilestone, JournalPage, RarityBandId, StatsPayload, UnlockRef };

export interface StatUnlock {
  /** unix seconds */
  t: number;
  gameId: number;
  platform: Platform;
  type: string | null;
  /** global % (0–100) or null when the platform does not report it */
  rarity: number | null;
  title: string;
  icon: string;
}

export interface StatGame {
  id: number;
  title: string;
  platform: Platform;
  playtimeMinutes: number;
  unlocked: number;
  total: number;
}

export interface StatsOptions {
  timeZone: string;
  /** unix ms; defaults to Date.now() */
  now?: number;
}

const DAY_MS = 86_400_000;
const formatters = new Map<string, Intl.DateTimeFormat>();

/** A valid IANA zone, or UTC. */
export function safeTimeZone(input: unknown): string {
  if (typeof input !== 'string' || input.length === 0 || input.length > 64) return 'UTC';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: input });
    return input;
  } catch {
    return 'UTC';
  }
}

export interface LocalParts {
  day: string;
  month: string;
  year: number;
  /** 0 = Monday … 6 = Sunday */
  weekday: number;
  hour: number;
}

const WEEKDAYS: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

export function localParts(ms: number, timeZone: string): LocalParts {
  let fmt = formatters.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', weekday: 'short', hourCycle: 'h23',
    });
    formatters.set(timeZone, fmt);
  }
  const parts: Record<string, string> = {};
  for (const part of fmt.formatToParts(ms)) parts[part.type] = part.value;
  const month = `${parts.year}-${parts.month}`;
  return {
    day: `${month}-${parts.day}`,
    month,
    year: Number(parts.year),
    weekday: WEEKDAYS[parts.weekday] ?? 0,
    hour: Number(parts.hour) % 24,
  };
}

/** Days since epoch for a 'YYYY-MM-DD' key (calendar arithmetic, no zone). */
export function dayNumber(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

function dayFromNumber(n: number): string {
  return new Date(n * DAY_MS).toISOString().slice(0, 10);
}

function monthRange(first: string, last: string): string[] {
  const out: string[] = [];
  let [y, m] = first.split('-').map(Number);
  const [ly, lm] = last.split('-').map(Number);
  while (y < ly || (y === ly && m <= lm)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return out;
}

/** Rarity-weighted points: 100 ÷ % of players, at least 1 (1% → 100, 50% → 2). */
export function rarityPoints(rarity: number | null): number {
  if (rarity === null || !Number.isFinite(rarity)) return 0;
  return Math.max(1, Math.round(100 / Math.max(rarity, 1)));
}

export function rarityBand(rarity: number): RarityBandId {
  for (const band of RARITY_BANDS) if (rarity < band.max) return band.id;
  return 'common';
}

export function streaks(days: Iterable<string>, today: string): StatsPayload['streak'] {
  const numbers = [...new Set(days)].map(dayNumber).sort((a, b) => a - b);
  let longest = 0;
  let longestStart: number | null = null;
  let runStart = 0;
  let run = 0;
  for (let i = 0; i < numbers.length; i++) {
    if (i > 0 && numbers[i] === numbers[i - 1] + 1) run += 1;
    else { run = 1; runStart = numbers[i]; }
    if (run > longest) { longest = run; longestStart = runStart; }
  }
  const set = new Set(numbers);
  const todayN = dayNumber(today);
  let cursor = set.has(todayN) ? todayN : todayN - 1;
  let current = 0;
  while (set.has(cursor)) { current += 1; cursor -= 1; }
  return {
    current,
    longest,
    longestStart: longestStart === null ? null : dayFromNumber(longestStart),
    longestEnd: longestStart === null ? null : dayFromNumber(longestStart + longest - 1),
  };
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function isPerfect(game: StatGame): boolean {
  return game.total > 0 && game.unlocked >= game.total;
}

function percentOf(game: StatGame): number {
  return game.total > 0 ? (game.unlocked / game.total) * 100 : 0;
}

export function computeStats(unlocks: StatUnlock[], games: StatGame[], options: StatsOptions): StatsPayload {
  const tz = options.timeZone;
  const nowMs = options.now ?? Date.now();
  const today = localParts(nowMs, tz).day;
  const gameById = new Map(games.map((game) => [game.id, game]));
  const sorted = [...unlocks].filter((u) => u.t > 0).sort((a, b) => a.t - b.t);

  const dayCounts = new Map<string, number>();
  const monthUnlocks = new Map<string, number>();
  const yearUnlocks = new Map<number, number>();
  const weekHour = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  const firstUnlock = new Map<number, number>();
  const lastUnlock = new Map<number, number>();
  const bands = new Map<RarityBandId, number>(RARITY_BANDS.map((b) => [b.id, 0]));
  let rarityUnknown = 0;
  let ultraRare = 0;
  let points = 0;
  let platinums = 0;
  const platinumTimes: number[] = [];

  for (const unlock of sorted) {
    const p = localParts(unlock.t * 1000, tz);
    dayCounts.set(p.day, (dayCounts.get(p.day) ?? 0) + 1);
    monthUnlocks.set(p.month, (monthUnlocks.get(p.month) ?? 0) + 1);
    yearUnlocks.set(p.year, (yearUnlocks.get(p.year) ?? 0) + 1);
    weekHour[p.weekday][p.hour] += 1;
    if (!firstUnlock.has(unlock.gameId)) firstUnlock.set(unlock.gameId, unlock.t);
    lastUnlock.set(unlock.gameId, unlock.t);
    if (unlock.rarity === null) rarityUnknown += 1;
    else {
      const band = rarityBand(unlock.rarity);
      bands.set(band, (bands.get(band) ?? 0) + 1);
      if (unlock.rarity < 5) ultraRare += 1;
      points += rarityPoints(unlock.rarity);
    }
    if ((unlock.type ?? '').toLowerCase() === 'platinum') {
      platinums += 1;
      platinumTimes.push(unlock.t);
    }
  }

  // Completions: 100% games (date = last unlock) and PSN platinums.
  const completionTimes: number[] = [...platinumTimes];
  const timeTo100: StatsPayload['timeTo100'] = [];
  for (const game of games) {
    if (!isPerfect(game)) continue;
    const last = lastUnlock.get(game.id);
    const first = firstUnlock.get(game.id);
    if (!last || !first) continue;
    if (game.platform !== 'psn') completionTimes.push(last);
    timeTo100.push({
      gameId: game.id, title: game.title, platform: game.platform,
      days: Math.max(1, dayNumber(localParts(last * 1000, tz).day) - dayNumber(localParts(first * 1000, tz).day) + 1),
      hours: Math.round(game.playtimeMinutes / 60),
      completedAt: last,
    });
  }
  timeTo100.sort((a, b) => a.days - b.days);

  const monthCompletions = new Map<string, number>();
  const yearCompletions = new Map<number, number>();
  for (const t of completionTimes) {
    const p = localParts(t * 1000, tz);
    monthCompletions.set(p.month, (monthCompletions.get(p.month) ?? 0) + 1);
    yearCompletions.set(p.year, (yearCompletions.get(p.year) ?? 0) + 1);
  }

  // Average completion over time: at the end of each month, the mean % over
  // the games started by then, using today's achievement totals.
  const started = games.filter((g) => g.unlocked > 0 && g.total > 0);
  const monthly: StatsPayload['monthly'] = [];
  if (sorted.length > 0) {
    const months = monthRange(localParts(sorted[0].t * 1000, tz).month, localParts(nowMs, tz).month);
    const unlockedSoFar = new Map<number, number>();
    let index = 0;
    for (const month of months) {
      while (index < sorted.length && localParts(sorted[index].t * 1000, tz).month <= month) {
        const id = sorted[index].gameId;
        unlockedSoFar.set(id, (unlockedSoFar.get(id) ?? 0) + 1);
        index += 1;
      }
      let sum = 0;
      let count = 0;
      for (const [id, n] of unlockedSoFar) {
        const game = gameById.get(id);
        if (!game || game.total <= 0) continue;
        sum += Math.min(100, (n / game.total) * 100);
        count += 1;
      }
      monthly.push({
        month,
        unlocks: monthUnlocks.get(month) ?? 0,
        completions: monthCompletions.get(month) ?? 0,
        avgCompletion: count ? round1(sum / count) : 0,
      });
    }
  }

  const years = [...new Set([...yearUnlocks.keys(), ...yearCompletions.keys()])]
    .sort((a, b) => a - b)
    .map((year) => ({ year, unlocks: yearUnlocks.get(year) ?? 0, completions: yearCompletions.get(year) ?? 0 }));

  const completionBuckets = Array<number>(11).fill(0);
  for (const game of started) {
    const pct = percentOf(game);
    completionBuckets[pct >= 100 ? 10 : Math.floor(pct / 10)] += 1;
  }

  const byPlatformMap = new Map<Platform, StatsPayload['byPlatform'][number] & { sum: number }>();
  for (const game of games) {
    const entry = byPlatformMap.get(game.platform) ?? { platform: game.platform, unlocks: 0, gamesStarted: 0, gamesPerfect: 0, avgCompletion: 0, playtimeHours: 0, sum: 0 };
    entry.playtimeHours += game.playtimeMinutes / 60;
    if (game.unlocked > 0 && game.total > 0) { entry.gamesStarted += 1; entry.sum += percentOf(game); }
    if (isPerfect(game)) entry.gamesPerfect += 1;
    byPlatformMap.set(game.platform, entry);
  }
  for (const unlock of sorted) {
    const entry = byPlatformMap.get(unlock.platform);
    if (entry) entry.unlocks += 1;
  }
  const byPlatform = [...byPlatformMap.values()]
    .map(({ sum, ...entry }) => ({ ...entry, avgCompletion: entry.gamesStarted ? round1(sum / entry.gamesStarted) : 0, playtimeHours: Math.round(entry.playtimeHours) }))
    .sort((a, b) => b.unlocks - a.unlocks);

  const toRef = (u: StatUnlock): UnlockRef => ({
    t: u.t, gameId: u.gameId, gameName: gameById.get(u.gameId)?.title ?? '', platform: u.platform,
    title: u.title, icon: u.icon, rarity: u.rarity, type: u.type,
  });
  const rarest = sorted.filter((u) => u.rarity !== null).sort((a, b) => a.rarity! - b.rarity! || b.t - a.t).slice(0, 25).map(toRef);

  let busiestDay: StatsPayload['busiestDay'] = null;
  for (const [day, count] of dayCounts) if (!busiestDay || count > busiestDay.count) busiestDay = { day, count };

  const avgCompletion = started.length ? round1(started.reduce((sum, g) => sum + percentOf(g), 0) / started.length) : 0;

  return {
    totals: {
      unlocks: sorted.length,
      gamesStarted: started.length,
      gamesPerfect: games.filter(isPerfect).length,
      platinums,
      avgCompletion,
      playtimeHours: Math.round(games.reduce((sum, g) => sum + g.playtimeMinutes, 0) / 60),
      ultraRare,
      rarityPoints: points,
      activeDays: dayCounts.size,
    },
    streak: streaks(dayCounts.keys(), today),
    busiestDay,
    monthly,
    years,
    rarityBands: RARITY_BANDS.map((band) => ({ id: band.id, count: bands.get(band.id) ?? 0 })),
    rarityUnknown,
    rarest,
    weekHour,
    completionBuckets,
    timeTo100,
    medianDaysTo100: median(timeTo100.map((entry) => entry.days)),
    byPlatform,
    topPlaytime: [...games]
      .filter((g) => g.playtimeMinutes > 0)
      .sort((a, b) => b.playtimeMinutes - a.playtimeMinutes)
      .slice(0, 15)
      .map((g) => ({ gameId: g.id, title: g.title, platform: g.platform, hours: Math.round(g.playtimeMinutes / 60), percent: Math.round(percentOf(g)) })),
  };
}

// ─── Journal ─────────────────────────────────────────────────────────────

const ITEMS_PER_GAME = 6;

/**
 * Days with any activity (unlocks, notes, plan milestones), newest first,
 * strictly before `before` (a 'YYYY-MM-DD'; omitted = from today on).
 */
export function buildJournal(
  unlocks: StatUnlock[],
  games: StatGame[],
  notes: Map<string, string>,
  milestones: JournalMilestone[],
  options: StatsOptions & { before?: string | null; limit: number },
): JournalPage {
  const tz = options.timeZone;
  const gameById = new Map(games.map((game) => [game.id, game]));
  const sorted = [...unlocks].filter((u) => u.t > 0).sort((a, b) => a.t - b.t);
  const first = new Map<number, number>();
  const last = new Map<number, number>();
  for (const u of sorted) {
    if (!first.has(u.gameId)) first.set(u.gameId, u.t);
    last.set(u.gameId, u.t);
  }

  const byDay = new Map<string, JournalDay>();
  const dayOf = (key: string): JournalDay => {
    let entry = byDay.get(key);
    if (!entry) {
      entry = { day: key, unlockCount: 0, games: [], completions: [], started: [], milestones: [], note: null };
      byDay.set(key, entry);
    }
    return entry;
  };

  for (const u of sorted) {
    const day = dayOf(localParts(u.t * 1000, tz).day);
    day.unlockCount += 1;
    const gameName = gameById.get(u.gameId)?.title ?? '';
    let group = day.games.find((g) => g.gameId === u.gameId);
    if (!group) {
      group = { gameId: u.gameId, gameName, platform: u.platform, count: 0, items: [] };
      day.games.push(group);
    }
    group.count += 1;
    if (group.items.length < ITEMS_PER_GAME) {
      group.items.push({ t: u.t, gameId: u.gameId, gameName, platform: u.platform, title: u.title, icon: u.icon, rarity: u.rarity, type: u.type });
    }
    if ((u.type ?? '').toLowerCase() === 'platinum') day.completions.push({ gameId: u.gameId, gameName, platform: u.platform, kind: 'platinum' });
    if (first.get(u.gameId) === u.t && !day.started.some((s) => s.gameId === u.gameId)) {
      day.started.push({ gameId: u.gameId, gameName, platform: u.platform });
    }
  }
  for (const game of games) {
    if (!isPerfect(game) || game.platform === 'psn') continue;
    const t = last.get(game.id);
    if (!t) continue;
    dayOf(localParts(t * 1000, tz).day).completions.push({ gameId: game.id, gameName: game.title, platform: game.platform, kind: 'perfect' });
  }
  const today = localParts(options.now ?? Date.now(), tz).day;
  for (const milestone of milestones) {
    if (milestone.day <= today) dayOf(milestone.day).milestones.push(milestone.title);
  }
  for (const [day, body] of notes) dayOf(day).note = body;

  for (const day of byDay.values()) day.games.sort((a, b) => b.count - a.count);

  const keys = [...byDay.keys()]
    .filter((day) => !options.before || day < options.before)
    .sort((a, b) => (a < b ? 1 : -1));
  const page = keys.slice(0, options.limit);
  return {
    days: page.map((key) => byDay.get(key)!),
    nextBefore: keys.length > options.limit ? page[page.length - 1] : null,
  };
}
