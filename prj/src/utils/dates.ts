/** Date utilities for time-series handling. */

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2})?)?/;
const MONTH_NAMES = [
  'jan', 'feb', 'mar', 'apr', 'may', 'jun',
  'jul', 'aug', 'sep', 'oct', 'nov', 'dec',
];

/** Parse a label into a sortable timestamp, or null when not a date. */
export function parseDateLabel(label: string): number | null {
  const text = label.trim();
  if (!text) return null;

  // ISO: 2024-01-15, 2024-01-15T10:30, 2024/01/15
  const iso = text.match(ISO_DATE_RE);
  if (iso) {
    const normalized = text.replace(/\//g, '-').replace(' ', 'T');
    const time = Date.parse(normalized);
    if (!Number.isNaN(time)) return time;
  }

  // Year only: 2024
  if (/^\d{4}$/.test(text)) {
    return Date.UTC(Number(text), 0, 1);
  }

  // Month name: Jan 2024, January 2024, Mar-24
  const month = text.toLowerCase().match(/^([a-z]{3,9})[\s\-.]*(\d{2,4})?$/);
  if (month) {
    const idx = MONTH_NAMES.indexOf(month[1].slice(0, 3));
    if (idx >= 0) {
      let year = month[2] ? Number(month[2]) : 2001;
      if (year < 100) year += 2000;
      return Date.UTC(year, idx, 1);
    }
  }

  // Numeric year-month: 2024-01 or 202401
  const ym = text.match(/^(\d{4})[-.]?(\d{2})$/);
  if (ym) {
    const m = Number(ym[2]);
    if (m >= 1 && m <= 12) return Date.UTC(Number(ym[1]), m - 1, 1);
  }

  return null;
}

/** Are these labels date-like? Requires most of them to parse. */
export function labelsAreDates(labels: string[]): boolean {
  if (labels.length === 0) return false;
  const parsed = labels.filter((label) => parseDateLabel(label) !== null);
  return parsed.length / labels.length >= 0.9;
}

/**
 * Sort labels chronologically when they are dates; otherwise keep order.
 * Returns labels plus the aligned permutation so series values can be
 * reordered the same way.
 */
export function sortLabelsChronologically(
  labels: string[],
): { labels: string[]; order: number[]; isTimeSeries: boolean } {
  if (!labelsAreDates(labels)) {
    return { labels, order: labels.map((_, i) => i), isTimeSeries: false };
  }
  const order = labels
    .map((label, index) => ({ index, time: parseDateLabel(label) ?? 0 }))
    .sort((a, b) => a.time - b.time)
    .map((entry) => entry.index);
  return {
    labels: order.map((i) => labels[i]),
    order,
    isTimeSeries: true,
  };
}
