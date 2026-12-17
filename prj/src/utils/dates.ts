/** Date utilities for time-series handling. */

const ISO_DATE_RE = /^(\\d{4})-(\\d{2})-(\\d{2})(?:[T ]\\d{2}:\\d{2}(?::\\d{2}(?:\\.\\d+)?)?(?:Z|[+-]\\d{2}:?\\d{2})?)?$/i;
const SLASH_DATE_RE = /^(\\d{4})\\/(\\d{2})\\/(\\d{2})$/;
const WEEK_RANGE_RE = /^(\\d{4}-\\d{2}-\\d{2})\\/(\\d{4}-\\d{2}-\\d{2})$/;
const QUARTER_RE = /^(\\d{4})Q([1-4])$/i;
const MONTH_NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function validCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1000 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** Parse supported backend date labels into UTC timestamps. */
export function parseDateLabel(label: string): number | null {
  const text = label.trim();
  if (!text) return null;

  // Weekly buckets from pandas Period('W-SUN'): YYYY-MM-DD/YYYY-MM-DD.
  const week = text.match(WEEK_RANGE_RE);
  if (week) {
    const start = parseDateLabel(week[1]);
    const end = parseDateLabel(week[2]);
    if (start === null || end === null || end < start || end - start > 7 * 86400000) return null;
    return start;
  }

  // Quarterly buckets emitted by the analytics engine: YYYYQ1..YYYYQ4.
  const quarter = text.match(QUARTER_RE);
  if (quarter) return Date.UTC(Number(quarter[1]), (Number(quarter[2]) - 1) * 3, 1);

  const iso = text.match(ISO_DATE_RE);
  const slash = text.match(SLASH_DATE_RE);
  const dateMatch = iso ?? slash;
  if (dateMatch) {
    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    const day = Number(dateMatch[3]);
    if (!validCalendarDate(year, month, day)) return null;
    const normalized = slash ? `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T00:00:00Z` : (/[zZ]|[+-]\\d{2}:?\\d{2}$/.test(text) ? text.replace(' ', 'T') : `${text.replace(' ', 'T')}Z`);
    const timestamp = Date.parse(normalized);
    return Number.isFinite(timestamp) ? timestamp : null;
  }

  if (/^\\d{4}$/.test(text)) {
    const year = Number(text);
    return year >= 1000 ? Date.UTC(year, 0, 1) : null;
  }

  const month = text.toLowerCase().match(/^([a-z]{3,9})[\\s\\-.]*(\\d{2,4})$/);
  if (month) {
    const index = MONTH_NAMES.indexOf(month[1].slice(0, 3));
    if (index >= 0) {
      let year = Number(month[2]);
      if (year < 100) year += 2000;
      if (year >= 1000) return Date.UTC(year, index, 1);
    }
  }

  const yearMonth = text.match(/^(\\d{4})[-.]?(\\d{2})$/);
  if (yearMonth) {
    const year = Number(yearMonth[1]);
    const monthNumber = Number(yearMonth[2]);
    if (year >= 1000 && monthNumber >= 1 && monthNumber <= 12) return Date.UTC(year, monthNumber - 1, 1);
  }
  return null;
}

/** Treat labels as a time series only when every label is a valid date. */
export function labelsAreDates(labels: string[]): boolean {
  return labels.length > 0 && labels.every((label) => parseDateLabel(label) !== null);
}

/** Sort labels and return the same permutation for aligned series values. */
export function sortLabelsChronologically(labels: string[]): { labels: string[]; order: number[]; isTimeSeries: boolean } {
  const originalOrder = labels.map((_, index) => index);
  if (!labelsAreDates(labels)) return { labels, order: originalOrder, isTimeSeries: false };

  const order = labels
    .map((label, index) => ({ index, time: parseDateLabel(label)! }))
    .sort((a, b) => a.time - b.time || a.index - b.index)
    .map((entry) => entry.index);

  return { labels: order.map((index) => labels[index]), order, isTimeSeries: true };
}
