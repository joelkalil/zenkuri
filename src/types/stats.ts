/*
  Statistics and journal payloads (GET /api/stats, GET /api/journal).
  Shared by the server (server/stats/compute.ts) and the client.
*/

import type { Platform } from './steam';

export const RARITY_BANDS = [
  { id: 'lt1', max: 1 },
  { id: 'lt5', max: 5 },
  { id: 'lt10', max: 10 },
  { id: 'lt20', max: 20 },
  { id: 'lt50', max: 50 },
  { id: 'common', max: Infinity },
] as const;
export type RarityBandId = (typeof RARITY_BANDS)[number]['id'];

export interface UnlockRef {
  t: number;
  gameId: number;
  gameName: string;
  platform: Platform;
  title: string;
  icon: string;
  rarity: number | null;
  type: string | null;
}

export interface StatsPayload {
  totals: {
    unlocks: number;
    gamesStarted: number;
    gamesPerfect: number;
    platinums: number;
    avgCompletion: number;
    playtimeHours: number;
    ultraRare: number;
    rarityPoints: number;
    activeDays: number;
  };
  streak: { current: number; longest: number; longestStart: string | null; longestEnd: string | null };
  busiestDay: { day: string; count: number } | null;
  monthly: Array<{ month: string; unlocks: number; completions: number; avgCompletion: number }>;
  years: Array<{ year: number; unlocks: number; completions: number }>;
  rarityBands: Array<{ id: RarityBandId; count: number }>;
  rarityUnknown: number;
  rarest: UnlockRef[];
  weekHour: number[][];
  completionBuckets: number[];
  timeTo100: Array<{ gameId: number; title: string; platform: Platform; days: number; hours: number; completedAt: number }>;
  medianDaysTo100: number | null;
  byPlatform: Array<{ platform: Platform; unlocks: number; gamesStarted: number; gamesPerfect: number; avgCompletion: number; playtimeHours: number }>;
  topPlaytime: Array<{ gameId: number; title: string; platform: Platform; hours: number; percent: number }>;
}

export interface JournalMilestone { day: string; title: string }

export interface JournalDay {
  day: string;
  unlockCount: number;
  games: Array<{ gameId: number; gameName: string; platform: Platform; count: number; items: UnlockRef[] }>;
  completions: Array<{ gameId: number; gameName: string; platform: Platform; kind: 'perfect' | 'platinum' }>;
  started: Array<{ gameId: number; gameName: string; platform: Platform }>;
  milestones: string[];
  note: string | null;
}

export interface JournalPage {
  days: JournalDay[];
  /** pass as `before` for the next page; null at the end */
  nextBefore: string | null;
}
