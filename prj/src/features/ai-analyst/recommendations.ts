import type { ProfileResponse } from '@/types/api';

export type Recommendation = {
  id: string;
  question: string;
  reason: string;
  confidence: 'high' | 'medium';
};

type ProfileColumn = ProfileResponse['profile']['columns'][number];

const normalize = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const tokens = (value: string) => normalize(value).split('_').filter(Boolean);
const isNumeric = (type: string) => /int|float|double|decimal|numeric|number|long|short/i.test(type);
const isDate = (column: ProfileColumn) =>
  /date|timestamp|datetime/i.test(column.data_type) ||
  tokens(column.column_name).some((token) => ['date', 'datetime', 'timestamp'].includes(token));
const explicitId = (column: ProfileColumn) =>
  tokens(column.column_name).some((token) =>
    ['id', 'uuid', 'guid', 'index', 'serial', 'row_number'].includes(token));

function isLikelyIdentifier(column: ProfileColumn, rows: number): boolean {
  if (explicitId(column)) return true;
  if (rows <= 20 || column.unique_values <= 20) return false;
  const ratio = column.unique_values / rows;
  const keyName = tokens(column.column_name).some((token) =>
    ['key', 'code', 'ref', 'reference', 'identifier'].includes(token));
  // Do not discard continuous numeric measures merely because they are unique.
  return ratio >= 0.98 && (!isNumeric(column.data_type) || keyName);
}

function metricScore(column: ProfileColumn, rows: number): number {
  const name = tokens(column.column_name);
  let score = 0;
  if (name.some((t) => ['amount', 'value', 'revenue', 'sales', 'profit', 'price',
    'cost', 'salary', 'income', 'total', 'balance'].includes(t))) score += 24;
  if (name.some((t) => ['duration', 'time', 'score', 'rating', 'rate', 'percentage',
    'percent', 'quantity', 'volume', 'count', 'weight'].includes(t))) score += 16;
  if (name.some((t) => ['distance', 'experience', 'age', 'latitude', 'longitude'].includes(t))) score -= 8;
  if (name.some((t) => ['target', 'outcome', 'result', 'performance', 'response',
    'completion', 'elapsed', 'turnaround'].includes(t))) score += 10;
  const cardinality = rows > 0 ? column.unique_values / rows : 0;
  if (cardinality > 0.9 && column.unique_values > 30) score -= 4;
  if (column.missing_percentage > 50) score -= 12;
  else if (column.missing_percentage > 20) score -= 5;
  return score;
}

function dimensionScore(column: ProfileColumn): number {
  const name = tokens(column.column_name);
  let score = 0;
  if (name.some((t) => ['category', 'type', 'group', 'segment', 'region',
    'department', 'status', 'class', 'level', 'channel', 'mode', 'team', 'tier'].includes(t))) score += 14;
  if (name.some((t) => ['name', 'description', 'comment', 'address', 'email', 'phone'].includes(t))) score -= 14;
  const count = column.unique_values;
  if (count >= 2 && count <= 20) score += 12;
  else if (count <= 50) score += 4;
  else score -= 18;
  if (column.missing_percentage > 50) score -= 12;
  else if (column.missing_percentage > 20) score -= 5;
  return score;
}

const recommendation = (
  id: string, question: string, reason: string,
  confidence: Recommendation['confidence'] = 'medium',
): Recommendation => ({ id, question, reason, confidence });

export function buildRecommendations(profile: ProfileResponse | undefined): Recommendation[] {
  const columns = profile?.profile.columns ?? [];
  if (!columns.length) return [
    recommendation('overview', 'Give me an overview of this dataset.',
      'Start with the dataset size and structure.', 'high'),
    recommendation('quality', 'Are there any missing values or duplicate rows?',
      'Check data quality before interpreting results.', 'high'),
    recommendation('roles', 'Which columns are numerical, categorical and date fields?',
      'Understand the available analytical fields.', 'high'),
  ];

  const rows = profile?.profile.total_rows ?? 0;
  const usable = columns.filter((column) => !isLikelyIdentifier(column, rows));
  const metrics = usable.filter((c) => isNumeric(c.data_type) && c.unique_values > 1)
    .sort((a, b) => metricScore(b, rows) - metricScore(a, rows));
  const dates = usable.filter(isDate);
  const dimensions = usable.filter((c) =>
    !isNumeric(c.data_type) && !isDate(c) && c.unique_values > 1)
    .sort((a, b) => dimensionScore(b) - dimensionScore(a));

  const metric = metrics[0];
  const secondMetric = metrics[1];
  const dimension = dimensions[0];
  const secondDimension = dimensions[1];
  const date = dates[0];

  const items: Recommendation[] = [
    recommendation('overview', 'Give me an overview of this dataset.',
      'Summarizes the dataset structure and size.', 'high'),
    recommendation('quality', 'Are there any missing values or duplicate rows?',
      'Surfaces missing data and duplicate records.', 'high'),
    recommendation('roles', 'Which columns are numerical, categorical and date fields?',
      'Identifies fields available for analysis.', 'high'),
  ];

  if (metric) items.push(recommendation(
    'metric-summary', `Show the average ${metric.column_name}.`,
    `Uses a numeric field; ${metric.missing_percentage}% of its values are missing.`, 'high'));

  if (metric && dimension) {
    items.push(recommendation('grouped-average',
      `Compare average ${metric.column_name} across ${dimension.column_name}.`,
      `Compares a numeric measure across ${dimension.unique_values} groups.`, 'high'));
    items.push(recommendation('top-group',
      `Which ${dimension.column_name} has the highest average ${metric.column_name}?`,
      'Ranks groups by the selected measure.', 'medium'));
  } else if (dimension) {
    items.push(recommendation('dimension-count',
      `Show the distribution of records across ${dimension.column_name}.`,
      'Counts records in each available category.', 'high'));
  }

  if (metric && date) {
    items.push(recommendation('date-grouping',
      `Compare average ${metric.column_name} across ${date.column_name}.`,
      'Explores how the measure differs across date values.', 'medium'));
  } else if (secondMetric && dimension) {
    items.push(recommendation('second-metric',
      `Compare ${secondMetric.column_name} across ${dimension.column_name}.`,
      'Adds another numeric perspective.', 'medium'));
  } else if (secondDimension) {
    items.push(recommendation('second-dimension',
      `Show the distribution of records across ${secondDimension.column_name}.`,
      'Explores another categorical field.', 'medium'));
  }

  const seen = new Set<string>();
  return items.filter((item) => {
    const key = item.question.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 6);
}
