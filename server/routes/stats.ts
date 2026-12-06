/*
  Statistics and journal routes. Mounted under /api after requireAuth; every
  query is scoped to `req.userId`. The browser sends its IANA zone (`tz`) so
  days, months and hours match the user's calendar.
*/

import { Router } from 'express';
import { sendError } from '../errors';
import { buildJournal, computeStats, safeTimeZone } from '../stats/compute';
import { loadJournalNotes, loadPlanMilestones, loadStatGames, loadStatUnlocks, saveJournalNote } from '../stats/store';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const NOTE_MAX = 4000;

export const statsRouter = Router();

statsRouter.get('/', (req, res) => {
  const userId = req.userId!;
  res.json(computeStats(loadStatUnlocks(userId), loadStatGames(userId), { timeZone: safeTimeZone(req.query.tz) }));
});

export const journalRouter = Router();

journalRouter.get('/', (req, res) => {
  const userId = req.userId!;
  const before = typeof req.query.before === 'string' && DAY_RE.test(req.query.before) ? req.query.before : null;
  const limit = Math.min(60, Math.max(1, Number(req.query.limit) || 14));
  res.json(buildJournal(loadStatUnlocks(userId), loadStatGames(userId), loadJournalNotes(userId), loadPlanMilestones(userId), {
    timeZone: safeTimeZone(req.query.tz),
    before,
    limit,
  }));
});

journalRouter.put('/:day/note', (req, res) => {
  const { day } = req.params;
  const body = req.body?.body;
  if (!DAY_RE.test(day) || Number.isNaN(Date.parse(`${day}T00:00:00Z`))) {
    sendError(res, 400, 'validation.invalid', [{ field: 'day', code: 'invalid_format' }]);
    return;
  }
  if (typeof body !== 'string' || body.length > NOTE_MAX) {
    sendError(res, 400, 'validation.invalid', [{ field: 'body', code: typeof body === 'string' ? 'too_long' : 'invalid_type' }]);
    return;
  }
  res.json({ day, note: saveJournalNote(req.userId!, day, body) });
});
