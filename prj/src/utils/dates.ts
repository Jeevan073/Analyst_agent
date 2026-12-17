
/** Date utilities for time-series handling. */

const ISO_DATE_RE =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/i;

const SLASH_DATE_RE = /^(\d{4})\/(\d{2})\/(\d{2})$/;

const MONTH_NAMES = [
  'jan', 'feb', 'mar', 'apr', 'may', 'jun',
  'jul', 'aug', 'sep', 'oct', 'nov', 'dec',
];

/** Validate calendar dates without allowing JavaScript date rollover. */
function validCalendarDate(
  year: number,
  month: number,
  day: number,
): boolean {
  if (
    year < 1000 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return false;
  }

  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Parse a label into a sortable timestamp, or null when not a valid date. */
export function parseDateLabel(label: string): number | null {
  const text = label.trim();

  if (!text) return null;

  // ISO date or datetime: 2024-01-15 or 2024-01-15T10:30:00Z
  const iso = text.match(ISO_DATE_RE);
  const slash = text.match(SLASH_DATE_RE);
  const dateMatch = iso ?? slash;

  if (dateMatch) {
    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    const day = Number(dateMatch[3]);

    if (!validCalendarDate(year, month, day)) {
      return null;
    }

    const normalized = slash
      ? `${text.replace(/\//g, '-')}T00:00:00Z`
      : text.replace(' ', 'T');

    const timestamp = Date.parse(normalized);

    return Number.isFinite(timestamp) ? timestamp : null;
  }

  // Year only: 2024
  if (/^\d{4}$/.test(text)) {
    const year = Number(text);
    return year >= 1000 ? Date.UTC(year, 0, 1) : null;
  }

  // Month name: Jan 2024, January 2024, Mar-24
  const month = text
    .toLowerCase()
    .match(/^([a-z]{3,9})[\s\-.]*(\d{2,4})$/);

  if (month) {
    const index = MONTH_NAMES.indexOf(month[1].slice(0, 3));

    if (index >= 0) {
      let year = Number(month[2]);

      // Preserve the existing convention: 24 means 2024.
      if (year < 100) {
        year += 2000;
      }

      if (year >= 1000) {
        return Date.UTC(year, index, 1);
      }
    }
  }

  // Numeric year-month: 2024-01 or 202401
  const yearMonth = text.match(/^(\d{4})[-.]?(\d{2})$/);

  if (yearMonth) {
    const year = Number(yearMonth[1]);
    const monthNumber = Number(yearMonth[2]);

    if (
      year >= 1000 &&
      monthNumber >= 1 &&
      monthNumber <= 12
    ) {
      return Date.UTC(year, monthNumber - 1, 1);
    }
  }

  return null;
}

/** All labels must be valid dates before treating the result as a time series. */
export function labelsAreDates(labels: string[]): boolean {
  return (
    labels.length > 0 &&
    labels.every((label) => parseDateLabel(label) !== null)
  );
}

/**
 * Sort labels chronologically when every label is a valid date.
 * Otherwise preserve the original order.
 *
 * Returns the aligned permutation so series values remain associated
 * with their original labels.
 */
export function sortLabelsChronologically(
  labels: string[],
): {
  labels: string[];
  order: number[];
  isTimeSeries: boolean;
} {
  const originalOrder = labels.map((_, index) => index);

  if (!labelsAreDates(labels)) {
    return {
      labels,
      order: originalOrder,
      isTimeSeries: false,
    };
  }

  const order = labels
    .map((label, index) => ({
      index,
      time: parseDateLabel(label)!,
    }))
    .sort((a, b) => a.time - b.time || a.index - b.index)
    .map((entry) => entry.index);

  return {
    labels: order.map((index) => labels[index]),
    order,
    isTimeSeries: true,
  };
}
