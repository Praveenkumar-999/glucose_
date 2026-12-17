import express from 'express';
import { query } from '../db/index.js';
import { authMiddleware } from '../middleware/auth.js';
import {
  TIME_SLOTS,
  TIME_SLOT_LABELS,
  VALID_TIME_SLOT_KEYS,
  MAX_READINGS_PER_DAY,
  getEffectiveToday,
  isValidDateString,
  isFutureDate,
  validateReadingPayload,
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

export function formatReading(row) {
  return {
    id: row.id,
    user_id: row.user_id,
    date: row.date,
    time_slot: row.time_slot,
    time_slot_label: TIME_SLOT_LABELS[row.time_slot] || row.time_slot,
    glucose_value: Number(row.glucose_value),
    recorded_at: row.recorded_at,
    updated_at: row.updated_at,
  };
}

export function buildSummary(readings) {
  if (!readings || readings.length === 0) {
    return {
      highest: null,
      lowest: null,
      average: null,
      totalReadings: 0,
      highestSlot: null,
      lowestSlot: null,
    };
  }

  let highestItem = readings[0];
  let lowestItem = readings[0];
  let sum = 0;

  for (const r of readings) {
    const val = Number(r.glucose_value);
    sum += val;
    if (val > Number(highestItem.glucose_value)) highestItem = r;
    if (val < Number(lowestItem.glucose_value)) lowestItem = r;
  }

  return {
    highest: Number(highestItem.glucose_value),
    lowest: Number(lowestItem.glucose_value),
    average: Number((sum / readings.length).toFixed(1)),
    totalReadings: readings.length,
    highestSlot: TIME_SLOT_LABELS[highestItem.time_slot] || highestItem.time_slot,
    lowestSlot: TIME_SLOT_LABELS[lowestItem.time_slot] || lowestItem.time_slot,
  };
}

function buildDailyInsight(count) {
  if (count === 0) {
    return {
      headline: "You haven't logged a reading yet today.",
      message: 'Start with your morning slot or whenever you take your next check — every log builds clarity.',
      remaining: MAX_READINGS_PER_DAY,
    };
  }
  if (count === 1) {
    return {
      headline: "You've recorded 1 reading today.",
      message: 'Great start! Three more daily slots remain whenever you are ready.',
      remaining: 3,
    };
  }
  if (count === 2) {
    return {
      headline: "You've recorded 2 readings today.",
      message: "You're halfway through today's tracking rhythm. Keep going at your own pace.",
      remaining: 2,
    };
  }
  if (count === 3) {
    return {
      headline: "You've recorded 3 readings today.",
      message: 'One more reading to complete your daily tracking.',
      remaining: 1,
    };
  }
  return {
    headline: "You've recorded all 4 readings today!",
    message: 'Awesome consistency — your full daily glucose log is complete.',
    remaining: 0,
  };
}

// GET /api/readings/today
router.get('/today', async (req, res, next) => {
  try {
    const todayStr = getEffectiveToday(req.headers['x-client-date']);
    const targetDate = req.query.date ? String(req.query.date) : todayStr;

    if (!isValidDateString(targetDate)) {
      return res.status(400).json({ error: 'Invalid date parameter.' });
    }
    if (isFutureDate(targetDate, todayStr)) {
      return res.status(400).json({ error: 'Future dates are not allowed.' });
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

    const summary = buildSummary(readings);

    return res.json({
      date: targetDate,
      summary: {
        ...summary,
        completedSlots: readings.length,
        totalSlots: MAX_READINGS_PER_DAY,
      },
      slots,
      readings,
      insight: buildDailyInsight(readings.length),
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/readings
router.get('/', async (req, res, next) => {
  try {
    const {
      date,
      startDate,
      endDate,
      month,
      timeSlot,
      search,
      page = '1',
      limit = '10',
      all,
    } = req.query;

    const conditions = ['user_id = $1'];
    const params = [req.user.id];
    let idx = 2;

    if (date) {
      if (!isValidDateString(String(date))) {
        return res.status(400).json({ error: 'Invalid date filter format (use YYYY-MM-DD).' });
      }
      conditions.push(`date = $${idx++}`);
      params.push(String(date));
    }

    if (month) {
      const monthStr = String(month);
      if (!/^\d{4}-\d{2}$/.test(monthStr)) {
        return res.status(400).json({ error: 'Invalid month filter format (use YYYY-MM).' });
      }
      const [y, m] = monthStr.split('-').map(Number);
      const firstDay = `${monthStr}-01`;
      const lastDayNum = new Date(Date.UTC(y, m, 0)).getUTCDate();
      const lastDay = `${monthStr}-${String(lastDayNum).padStart(2, '0')}`;
      conditions.push(`date >= $${idx++} AND date <= $${idx++}`);
      params.push(firstDay, lastDay);
    }

    if (startDate) {
      if (!isValidDateString(String(startDate))) {
        return res.status(400).json({ error: 'Invalid startDate format (use YYYY-MM-DD).' });
      }
      conditions.push(`date >= $${idx++}`);
      params.push(String(startDate));
    }

    if (endDate) {
      if (!isValidDateString(String(endDate))) {
        return res.status(400).json({ error: 'Invalid endDate format (use YYYY-MM-DD).' });
      }
      conditions.push(`date <= $${idx++}`);
      params.push(String(endDate));
    }

    if (timeSlot) {
      if (!VALID_TIME_SLOT_KEYS.has(String(timeSlot))) {
        return res.status(400).json({ error: 'Invalid timeSlot filter.' });
      }
      conditions.push(`time_slot = $${idx++}`);
      params.push(String(timeSlot));
    }

    if (search && String(search).trim() !== '') {
      const q = String(search).trim().toLowerCase();
      const matchingSlots = TIME_SLOTS.filter((s) =>
        s.label.toLowerCase().includes(q) || s.key.toLowerCase().includes(q)
      ).map((s) => s.key);

      const likeParam = `%${q}%`;
      if (matchingSlots.length > 0) {
        conditions.push(
          `(TO_CHAR(date, 'YYYY-MM-DD') ILIKE $${idx} OR CAST(glucose_value AS TEXT) ILIKE $${idx} OR time_slot = ANY($${idx + 1}))`
        );
        params.push(likeParam, matchingSlots);
        idx += 2;
      } else {
        conditions.push(
          `(TO_CHAR(date, 'YYYY-MM-DD') ILIKE $${idx} OR CAST(glucose_value AS TEXT) ILIKE $${idx})`
        );
        params.push(likeParam);
        idx += 1;
      }
    }

    const whereClause = conditions.join(' AND ');

    const countResult = await query(
      `SELECT COUNT(*)::int AS total FROM readings WHERE ${whereClause}`,
      params
    );
    const total = Number(countResult.rows[0]?.total || 0);

    const parsedPage = Math.max(1, parseInt(String(page), 10) || 1);
    const parsedLimit =
      all === 'true'
        ? Math.max(total, 1)
        : Math.min(100, Math.max(1, parseInt(String(limit), 10) || 10));
    const offset = all === 'true' ? 0 : (parsedPage - 1) * parsedLimit;

    const sortDir = req.query.sort === 'asc' ? 'ASC' : 'DESC';

    const listResult = await query(
      `SELECT id, user_id, TO_CHAR(date, 'YYYY-MM-DD') AS date, time_slot, glucose_value, recorded_at, updated_at
       FROM readings
       WHERE ${whereClause}
       ORDER BY date ${sortDir}, ${SLOT_ORDER_SQL} ${sortDir}
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, parsedLimit, offset]
    );

    const readings = listResult.rows.map(formatReading);

    return res.json({
      readings,
      pagination: {
        total,
        page: all === 'true' ? 1 : parsedPage,
        limit: parsedLimit,
        totalPages: Math.max(1, Math.ceil(total / parsedLimit)),
      },
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/readings
router.post('/', async (req, res, next) => {
  try {
    const todayStr = getEffectiveToday(req.headers['x-client-date']);
    const validation = validateReadingPayload(req.body || {}, todayStr);

    if (!validation.valid) {
      return res.status(400).json({
        error: Object.values(validation.errors)[0],
        errors: validation.errors,
      });
    }

    const { date, time_slot, glucose_value } = validation.sanitized;

    const existingForDay = await query(
      `SELECT id, time_slot FROM readings WHERE user_id = $1 AND date = $2`,
      [req.user.id, date]
    );

    const duplicate = existingForDay.rows.find((r) => r.time_slot === time_slot);
    if (duplicate) {
      const slotLabel = TIME_SLOT_LABELS[time_slot];
      return res.status(409).json({
        error: `A reading for ${slotLabel} on ${date} already exists. Please edit it instead.`,
        errors: {
          time_slot: `${slotLabel} is already recorded for ${date}.`,
        },
      });
    }

    if (existingForDay.rows.length >= MAX_READINGS_PER_DAY) {
      return res.status(409).json({
        error: `Maximum of ${MAX_READINGS_PER_DAY} readings per date has been reached for ${date}.`,
      });
    }

    const insertResult = await query(
      `INSERT INTO readings (user_id, date, time_slot, glucose_value)
       VALUES ($1, $2, $3, $4)
       RETURNING id, user_id, TO_CHAR(date, 'YYYY-MM-DD') AS date, time_slot, glucose_value, recorded_at, updated_at`,
      [req.user.id, date, time_slot, glucose_value]
    );

    return res.status(201).json({
      reading: formatReading(insertResult.rows[0]),
      message: 'Glucose reading saved successfully.',
    });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/readings/:id
router.put('/:id', async (req, res, next) => {
  try {
    const readingId = Number(req.params.id);
    if (!Number.isInteger(readingId) || readingId <= 0) {
      return res.status(400).json({ error: 'Invalid reading ID.' });
    }

    const existingRes = await query(
      `SELECT id, user_id, TO_CHAR(date, 'YYYY-MM-DD') AS date, time_slot, glucose_value
       FROM readings
       WHERE id = $1 AND user_id = $2`,
      [readingId, req.user.id]
    );

    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Reading not found.' });
    }

    const existing = existingRes.rows[0];
    const payload = {
      date: req.body?.date ?? existing.date,
      time_slot: req.body?.time_slot ?? existing.time_slot,
      glucose_value: req.body?.glucose_value ?? existing.glucose_value,
    };

    const todayStr = getEffectiveToday(req.headers['x-client-date']);
    const validation = validateReadingPayload(payload, todayStr);
    if (!validation.valid) {
      return res.status(400).json({
        error: Object.values(validation.errors)[0],
        errors: validation.errors,
      });
    }

    const { date, time_slot, glucose_value } = validation.sanitized;

    const sameDayRes = await query(
      `SELECT id, time_slot FROM readings WHERE user_id = $1 AND date = $2 AND id <> $3`,
      [req.user.id, date, readingId]
    );

    if (sameDayRes.rows.some((r) => r.time_slot === time_slot)) {
      const slotLabel = TIME_SLOT_LABELS[time_slot];
      return res.status(409).json({
        error: `A reading for ${slotLabel} on ${date} already exists.`,
        errors: {
          time_slot: `${slotLabel} is already recorded for ${date}.`,
        },
      });
    }

    if (sameDayRes.rows.length >= MAX_READINGS_PER_DAY) {
      return res.status(409).json({
        error: `Maximum of ${MAX_READINGS_PER_DAY} readings per date has been reached for ${date}.`,
      });
    }

    const updateResult = await query(
      `UPDATE readings
       SET date = $1, time_slot = $2, glucose_value = $3, updated_at = NOW()
       WHERE id = $4 AND user_id = $5
       RETURNING id, user_id, TO_CHAR(date, 'YYYY-MM-DD') AS date, time_slot, glucose_value, recorded_at, updated_at`,
      [date, time_slot, glucose_value, readingId, req.user.id]
    );

    return res.json({
      reading: formatReading(updateResult.rows[0]),
      message: 'Glucose reading updated successfully.',
    });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/readings/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const readingId = Number(req.params.id);
    if (!Number.isInteger(readingId) || readingId <= 0) {
      return res.status(400).json({ error: 'Invalid reading ID.' });
    }

    const deleteRes = await query(
      'DELETE FROM readings WHERE id = $1 AND user_id = $2 RETURNING id',
      [readingId, req.user.id]
    );

    if (deleteRes.rows.length === 0) {
      return res.status(404).json({ error: 'Reading not found.' });
    }

    return res.json({
      message: 'Reading deleted successfully.',
      id: readingId,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
