export const TIME_SLOTS = [
  { key: 'morning_fasting', label: 'Morning (Fasting)', order: 1 },
  { key: 'after_breakfast', label: 'After Breakfast', order: 2 },
  { key: 'after_lunch', label: 'After Lunch', order: 3 },
  { key: 'after_dinner', label: 'After Dinner', order: 4 },
];

export const VALID_TIME_SLOT_KEYS = new Set(TIME_SLOTS.map((s) => s.key));

export const TIME_SLOT_LABELS = Object.fromEntries(
  TIME_SLOTS.map((s) => [s.key, s.label])
);

export const GLUCOSE_MIN = 40;
export const GLUCOSE_MAX = 600;
export const MAX_READINGS_PER_DAY = 4;

/**
 * Returns local calendar date formatted as YYYY-MM-DD.
 */
export function getLocalTodayDateString(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Checks whether a string is a strictly valid YYYY-MM-DD calendar date.
 */
export function isValidDateString(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Determines the effective "today" date string, optionally honoring a client's
 * local date header if it is within 1 calendar day of server date (timezone-safe).
 */
export function getEffectiveToday(clientDateHeader) {
  const serverToday = getLocalTodayDateString();
  if (!clientDateHeader || !isValidDateString(clientDateHeader)) {
    return serverToday;
  }
  const serverMs = Date.parse(`${serverToday}T00:00:00Z`);
  const clientMs = Date.parse(`${clientDateHeader}T00:00:00Z`);
  const diffDays = Math.abs(clientMs - serverMs) / (1000 * 60 * 60 * 24);
  return diffDays <= 1 ? clientDateHeader : serverToday;
}

export function isFutureDate(dateStr, todayStr = getLocalTodayDateString()) {
  return dateStr > todayStr;
}

export function validateEmail(email) {
  if (typeof email !== 'string') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/**
 * Validates glucose value: whole integer strictly between 40 and 600 inclusive.
 */
export function validateGlucoseValue(rawValue) {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return { valid: false, error: 'Glucose value is required.' };
  }

  if (typeof rawValue === 'string') {
    const trimmed = rawValue.trim();
    if (!/^\d+$/.test(trimmed)) {
      return {
        valid: false,
        error: 'Glucose value must be a whole number between 40 and 600 mg/dL.',
      };
    }
    const parsed = Number(trimmed);
    if (!Number.isSafeInteger(parsed) || parsed < GLUCOSE_MIN || parsed > GLUCOSE_MAX) {
      return {
        valid: false,
        error: `Glucose value must be between ${GLUCOSE_MIN} and ${GLUCOSE_MAX} mg/dL.`,
      };
    }
    return { valid: true, value: parsed };
  }

  if (typeof rawValue !== 'number' || !Number.isInteger(rawValue)) {
    return {
      valid: false,
      error: 'Glucose value must be a whole number between 40 and 600 mg/dL.',
    };
  }

  if (rawValue < GLUCOSE_MIN || rawValue > GLUCOSE_MAX) {
    return {
      valid: false,
      error: `Glucose value must be between ${GLUCOSE_MIN} and ${GLUCOSE_MAX} mg/dL.`,
    };
  }

  return { valid: true, value: rawValue };
}

export function validateReadingPayload(
  { date, time_slot, glucose_value },
  todayStr = getLocalTodayDateString()
) {
  const errors = {};

  if (!isValidDateString(date)) {
    errors.date = 'Please provide a valid date in YYYY-MM-DD format.';
  } else if (isFutureDate(date, todayStr)) {
    errors.date = 'Future dates are not allowed. Please pick today or an earlier date.';
  }

  if (!time_slot || !VALID_TIME_SLOT_KEYS.has(time_slot)) {
    errors.time_slot =
      'Please select a valid time slot (Morning Fasting, After Breakfast, After Lunch, or After Dinner).';
  }

  const glucoseCheck = validateGlucoseValue(glucose_value);
  if (!glucoseCheck.valid) {
    errors.glucose_value = glucoseCheck.error;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      date,
      time_slot,
      glucose_value: glucoseCheck.value,
    },
  };
}
