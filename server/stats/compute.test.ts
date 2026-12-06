import { buildJournal, computeStats, dayNumber, localParts, rarityBand, rarityPoints, safeTimeZone, streaks } from './compute';
import type { StatGame, StatUnlock } from './compute';

let failures = 0;
function check(name: string, cond: boolean, detail = '') {
  if (!cond) { failures++; console.log(`  ✗ ${name} ${detail}`); } else console.log(`  ✓ ${name}`);
}

const TZ = 'America/Sao_Paulo';
// 2026-03-10 12:00 in São Paulo (UTC-3) = 15:00 UTC
const at = (day: string, hour = 12) => Math.floor(Date.parse(`${day}T00:00:00Z`) / 1000) + (hour + 3) * 3600;
const u = (gameId: number, t: number, rarity: number | null = 50, type: string | null = null): StatUnlock =>
  ({ t, gameId, platform: gameId === 3 ? 'psn' : 'steam', type, rarity, title: `a${t}`, icon: '' });

console.log('helpers');
check('safeTimeZone rejects junk', safeTimeZone('Not/AZone') === 'UTC' && safeTimeZone(TZ) === TZ);
check('localParts uses the zone (23:30 SP is still the same day)', localParts(Date.parse('2026-03-11T02:30:00Z'), TZ).day === '2026-03-10');
check('localParts weekday Monday=0', localParts(Date.parse('2026-03-09T15:00:00Z'), TZ).weekday === 0);
check('rarity bands', rarityBand(0.5) === 'lt1' && rarityBand(4.9) === 'lt5' && rarityBand(5) === 'lt10' && rarityBand(80) === 'common');
check('rarity points', rarityPoints(1) === 100 && rarityPoints(50) === 2 && rarityPoints(0.2) === 100 && rarityPoints(null) === 0);
check('dayNumber consecutive', dayNumber('2026-03-01') - dayNumber('2026-02-28') === 1);

console.log('streaks');
const s1 = streaks(['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-05', '2026-03-09', '2026-03-10'], '2026-03-10');
check('longest run', s1.longest === 3 && s1.longestStart === '2026-03-01' && s1.longestEnd === '2026-03-03', JSON.stringify(s1));
check('current run ending today', s1.current === 2);
check('current run ending yesterday still counts', streaks(['2026-03-09'], '2026-03-10').current === 1);
check('broken run is 0', streaks(['2026-03-07'], '2026-03-10').current === 0);

console.log('computeStats');
const games: StatGame[] = [
  { id: 1, title: 'Perfect', platform: 'steam', playtimeMinutes: 600, unlocked: 3, total: 3 },
  { id: 2, title: 'Half', platform: 'steam', playtimeMinutes: 120, unlocked: 1, total: 2 },
  { id: 3, title: 'Plat', platform: 'psn', playtimeMinutes: 0, unlocked: 2, total: 4 },
  { id: 4, title: 'Unplayed', platform: 'steam', playtimeMinutes: 30, unlocked: 0, total: 10 },
];
const unlocks: StatUnlock[] = [
  u(1, at('2026-01-05'), 0.5),
  u(1, at('2026-01-06'), 4),
  u(1, at('2026-02-10', 22), 60),
  u(2, at('2026-02-10', 23), null),
  u(3, at('2026-03-01'), 12),
  u(3, at('2026-03-02'), 2, 'platinum'),
];
const stats = computeStats(unlocks, games, { timeZone: TZ, now: Date.parse('2026-03-02T20:00:00Z') });
check('totals', stats.totals.unlocks === 6 && stats.totals.gamesStarted === 3 && stats.totals.gamesPerfect === 1 && stats.totals.platinums === 1, JSON.stringify(stats.totals));
check('avg completion over started games', stats.totals.avgCompletion === 66.7, String(stats.totals.avgCompletion));
check('ultra rare < 5%', stats.totals.ultraRare === 3);
check('rarity bands + unknown', stats.rarityBands.find((b) => b.id === 'lt1')!.count === 1 && stats.rarityUnknown === 1);
check('rarest sorted ascending', stats.rarest[0].rarity === 0.5 && stats.rarest[0].gameName === 'Perfect');
check('monthly covers every month', stats.monthly.map((m) => m.month).join() === '2026-01,2026-02,2026-03');
check('completions: 100% in Feb, platinum in Mar', stats.monthly[1].completions === 1 && stats.monthly[2].completions === 1);
check('avg completion trend', stats.monthly[0].avgCompletion === 66.7 && stats.monthly[1].avgCompletion === 75, JSON.stringify(stats.monthly));
check('streak current (Mar 1–2)', stats.streak.current === 2 && stats.streak.longest === 2);
check('time to 100%: Jan 5 → Feb 10', stats.timeTo100.length === 1 && stats.timeTo100[0].days === 37, JSON.stringify(stats.timeTo100));
check('weekHour counts every unlock', stats.weekHour.flat().reduce((a, b) => a + b, 0) === 6);
check('completion buckets', stats.completionBuckets[10] === 1 && stats.completionBuckets[5] === 2);
check('by platform', stats.byPlatform.find((p) => p.platform === 'steam')!.unlocks === 4);
check('top playtime excludes zero', stats.topPlaytime.length === 3 && stats.topPlaytime[0].title === 'Perfect');
check('empty input is safe', computeStats([], [], { timeZone: 'UTC' }).monthly.length === 0);

console.log('buildJournal');
const notes = new Map([['2026-02-20', 'pausa'], ['2026-01-06', 'bom dia']]);
const page1 = buildJournal(unlocks, games, notes, [{ day: '2026-03-01', title: 'Marco' }, { day: '2027-01-01', title: 'Futuro' }],
  { timeZone: TZ, limit: 3, now: Date.parse('2026-03-02T20:00:00Z') });
check('newest first, limited', page1.days.map((d) => d.day).join() === '2026-03-02,2026-03-01,2026-02-20', page1.days.map((d) => d.day).join());
check('cursor', page1.nextBefore === '2026-02-20');
check('platinum is a completion', page1.days[0].completions[0]?.kind === 'platinum');
check('milestone on its day, future skipped', page1.days[1].milestones.join() === 'Marco');
check('started on first unlock', page1.days[1].started[0]?.gameId === 3);
check('note-only day', page1.days[2].note === 'pausa' && page1.days[2].unlockCount === 0);
const page2 = buildJournal(unlocks, games, notes, [], { timeZone: TZ, limit: 10, before: page1.nextBefore });
check('second page', page2.days.map((d) => d.day).join() === '2026-02-10,2026-01-06,2026-01-05' && page2.nextBefore === null, page2.days.map((d) => d.day).join());
check('perfect completion on last unlock day', page2.days[0].completions.some((c) => c.kind === 'perfect' && c.gameId === 1));
check('note merged into activity day', page2.days[1].note === 'bom dia' && page2.days[1].unlockCount === 1);

if (failures > 0) { console.log(`\n${failures} failure(s)`); process.exit(1); }
console.log('\nall passed');
