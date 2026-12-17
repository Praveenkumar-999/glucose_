export const TIME_SLOTS = [
  {
    key: 'morning_fasting',
    label: 'Morning (Fasting)',
    shortLabel: 'Morning',
    hint: 'Before breakfast',
    pillBg: '#E5F2FF',
    pillColor: '#3558D4',
  },
  {
    key: 'after_breakfast',
    label: 'After Breakfast',
    shortLabel: 'Breakfast',
    hint: 'Post-meal check',
    pillBg: '#DDF8EC',
    pillColor: '#127B57',
  },
  {
    key: 'after_lunch',
    label: 'After Lunch',
    shortLabel: 'Lunch',
    hint: 'Midday check',
    pillBg: '#E9E8FF',
    pillColor: '#5A4ED8',
  },
  {
    key: 'after_dinner',
    label: 'After Dinner',
    shortLabel: 'Dinner',
    hint: 'Evening check',
    pillBg: '#FFF2EA',
    pillColor: '#B85A1C',
  },
];

export const SLOT_MAP = Object.fromEntries(TIME_SLOTS.map((s) => [s.key, s]));

export function getLocalTodayString(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getLocalCurrentMonthString(now = new Date()) {
  return getLocalTodayString(now).slice(0, 7);
}

export function getGreetingByHour(now = new Date()) {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatReadableDate(dateStr, options = {}) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
    ...options,
  });
}

export function formatLongDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatShortDay(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatTimeRecorded(isoTimestamp) {
  if (!isoTimestamp) return '—';
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}
