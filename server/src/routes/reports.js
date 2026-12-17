import express from 'express';
import { query } from '../db/index.js';
import { authMiddleware } from '../middleware/auth.js';
import { formatReading, buildSummary } from './readings.js';
import {
  TIME_SLOTS,
  getEffectiveToday,
  isValidDateString,
  isFutureDate,
} from '../utils/validation.js';

const router = express.Router();

router.use(authMiddleware);

const SLOT_ORDER_SQL = `
  CASE time_slot
    WHEN 'morning_fasting' THEN 1
    WHEN 'after_breakfast' THEN 2
    WHEN 'after_lunch' THEN 3
    WHEN 'after_dinner' THEN 4
    ELSE 5
  END
`;

function buildTrendSeries(readings) {
  const grouped = new Map();
  for (const r of readings) {
    if (!grouped.has(r.date)) {
      grouped.set(r.date, []);
    }
    grouped.get(r.date).push(r);
  }

  return Array.from(grouped.entries()).map(([date, dayReadings]) => {
    const values = dayReadings.map((d) => Number(d.glucose_value));
    const avg = Number(
      (values.reduce((acc, v) => acc + v, 0) / values.length).toFixed(1)
    );
    const slotMap = {};
    for (const d of dayReadings) {
      slotMap[d.time_slot] = Number(d.glucose_value);
    }
    return {
      date,
      average: avg,
      highest: Math.max(...values),
      lowest: Math.min(...values),
      count: dayReadings.length,
      ...slotMap,
    };
  });
}

function getPreviousMonthBounds(referenceDateStr) {
  const [year, month] = referenceDateStr.split('-').map(Number);
  const prevMonthDate = new Date(Date.UTC(year, month - 2, 1));
  const prevYear = prevMonthDate.getUTCFullYear();
  const prevMonth = prevMonthDate.getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();

  const monthStr = String(prevMonth).padStart(2, '0');
  const startDate = `${prevYear}-${monthStr}-01`;
  const endDate = `${prevYear}-${monthStr}-${String(lastDay).padStart(2, '0')}`;
  const label = prevMonthDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  return {
    month: `${prevYear}-${monthStr}`,
    startDate,
    endDate,
    label,
  };
}

// GET /api/reports/daily?date=YYYY-MM-DD
router.get('/daily', async (req, res, next) => {
  try {
    const todayStr = getEffectiveToday(req.headers['x-client-date']);
    const targetDate = req.query.date ? String(req.query.date) : todayStr;

    if (!isValidDateString(targetDate)) {
      return res.status(400).json({ error: 'Please provide a valid date (YYYY-MM-DD).' });
    }
    if (isFutureDate(targetDate, todayStr)) {
      return res.status(400).json({ error: 'Future dates cannot be included in reports.' });
    }

    const result = await query(
      `SELECT id, user_id, TO_CHAR(date, 'YYYY-MM-DD') AS date, time_slot, glucose_value, recorded_at, updated_at
       FROM readings
       WHERE user_id = $1 AND date = $2
       ORDER BY ${SLOT_ORDER_SQL}`,
      [req.user.id, targetDate]
    );

    const readings = result.rows.map(formatReading);
    const bySlot = new Map(readings.map((r) => [r.time_slot, r]));
    const slots = TIME_SLOTS.map((slot) => ({
      time_slot: slot.key,
      label: slot.label,
      order: slot.order,
      reading: bySlot.get(slot.key) || null,
    }));

    return res.json({
      date: targetDate,
      summary: buildSummary(readings),
      slots,
      readings,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/reports/month-to-date?date=YYYY-MM-DD
router.get('/month-to-date', async (req, res, next) => {
  try {
    const todayStr = getEffectiveToday(req.headers['x-client-date']);
    const targetDate = req.query.date ? String(req.query.date) : todayStr;

    if (!isValidDateString(targetDate)) {
      return res.status(400).json({ error: 'Please provide a valid date (YYYY-MM-DD).' });
    }
    if (isFutureDate(targetDate, todayStr)) {
      return res.status(400).json({ error: 'Future dates cannot be included in reports.' });
    }

    const startDate = `${targetDate.slice(0, 7)}-01`;

    const result = await query(
      `SELECT id, user_id, TO_CHAR(date, 'YYYY-MM-DD') AS date, time_slot, glucose_value, recorded_at, updated_at
       FROM readings
       WHERE user_id = $1 AND date >= $2 AND date <= $3
       ORDER BY date ASC, ${SLOT_ORDER_SQL} ASC`,
      [req.user.id, startDate, targetDate]
    );

    const readings = result.rows.map(formatReading);
    const [y, m] = targetDate.split('-').map(Number);
    const monthLabel = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });

    return res.json({
      period: {
        startDate,
        endDate: targetDate,
        month: targetDate.slice(0, 7),
        label: `${monthLabel} (Month-to-Date)`,
      },
      summary: buildSummary(readings),
      trend: buildTrendSeries(readings),
      readings,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/reports/previous-month?date=YYYY-MM-DD
router.get('/previous-month', async (req, res, next) => {
  try {
    const todayStr = getEffectiveToday(req.headers['x-client-date']);
    let period;

    if (req.query.month) {
      const monthStr = String(req.query.month);
      if (!/^\d{4}-\d{2}$/.test(monthStr)) {
        return res.status(400).json({ error: 'Invalid month format (use YYYY-MM).' });
      }
      const [y, m] = monthStr.split('-').map(Number);
      const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
      const startDate = `${monthStr}-01`;
      const endDate = `${monthStr}-${String(lastDay).padStart(2, '0')}`;
      if (startDate > todayStr) {
        return res.status(400).json({ error: 'Future months cannot be included in reports.' });
      }
      const label = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      });
      period = { month: monthStr, startDate, endDate, label };
    } else {
      const refDate = req.query.date ? String(req.query.date) : todayStr;
      if (!isValidDateString(refDate)) {
        return res.status(400).json({ error: 'Please provide a valid date (YYYY-MM-DD).' });
      }
      period = getPreviousMonthBounds(refDate);
    }

    const result = await query(
      `SELECT id, user_id, TO_CHAR(date, 'YYYY-MM-DD') AS date, time_slot, glucose_value, recorded_at, updated_at
       FROM readings
       WHERE user_id = $1 AND date >= $2 AND date <= $3
       ORDER BY date ASC, ${SLOT_ORDER_SQL} ASC`,
      [req.user.id, period.startDate, period.endDate]
    );

    const readings = result.rows.map(formatReading);

    return res.json({
      period,
      summary: buildSummary(readings),
      trend: buildTrendSeries(readings),
      readings,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
