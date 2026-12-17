/**
 * Response normalizers.
 * Convert verified backend response shapes into the NormalizedResult model
 * consumed by visualization components.
 *
 * DATA ACCURACY RULES:
 * - Numeric values come ONLY from structured `results[]` / `result` fields.
 * - Text answers are never parsed for numbers.
 * - Date labels are sorted chronologically for time series.
 */

import type { AnalyticsResponse, AnalyticsGroupedResult } from '@/types/api';
import type { DateGranularity, NormalizedResult } from '@/types/analysis';
import { sortLabelsChronologically } from '@/utils/dates';
import { operationLabel } from '@/utils/format';

function isGrouped(result: AnalyticsResponse): result is AnalyticsGroupedResult {
  return 'results' in result && Array.isArray(result.results);
}

function detectDateGranularity(labels: string[]): DateGranularity | undefined {
  if (labels.length === 0 || labels.some((label) => label === '—' || label === 'Unknown')) return undefined;
  if (labels.every((label) => /^\d{4}-\d{2}-\d{2}\/\d{4}-\d{2}-\d{2}$/.test(label))) return 'week';
  if (labels.every((label) => /^\d{4}-\d{2}-\d{2}$/.test(label))) return 'day';
  if (labels.every((label) => /^\d{4}-\d{2}$/.test(label))) return 'month';
  if (labels.every((label) => /^\d{4}Q[1-4]$/.test(label))) return 'quarter';
  if (labels.every((label) => /^\d{4}$/.test(label))) return 'year';
  return undefined;
}

function toNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

/**
 * Normalize a grouped analytics response.
 * The backend returns rows like { "<group_by>": "West", "result": 123 }.
 */
export function normalizeGroupedResult(
  response: AnalyticsGroupedResult,
  source: 'live' | 'demo',
): NormalizedResult {
  const groupKey = response.group_by;
  const rows = response.results.filter(
    (row) => row && typeof row === 'object' && groupKey in row,
  );

  const rawLabels = rows.map((row) => {
    const value = row[groupKey];
    return value === null || value === undefined ? '—' : String(value);
  });
  const values = rows.map((row) => toNumber(row.result));

  const { labels, order, isTimeSeries } = sortLabelsChronologically(rawLabels);
  const dateGranularity = isTimeSeries ? detectDateGranularity(labels) : undefined;

  return {
    kind: 'series',
    title: `${operationLabel(response.operation)}${response.column ? ` of ${response.column}` : ''} by ${groupKey}`,
    labels,
    series: [{ name: response.column ?? operationLabel(response.operation), values: order.map((i) => values[i]) }],
    isTimeSeries,
    meta: {
      operation: response.operation,
      column: response.column,
      groupBy: response.group_by,
      dateGranularity,
      filteredRows: response.filtered_rows,
      resultCount: response.result_count,
      source,
      datasetId: response.dataset_id,
      datasetName: response.filename,
    },
    warnings: [],
  };
}

/** Normalize a scalar analytics response into a single-value result. */
export function normalizeScalarResult(
  response: Extract<AnalyticsResponse, { result: unknown }>,
  source: 'live' | 'demo',
): NormalizedResult {
  return {
    kind: 'scalar',
    title: `${operationLabel(response.operation)}${response.column ? ` of ${response.column}` : ''}`,
    value: toNumber(response.result),
    labels: [],
    series: [],
    isTimeSeries: false,
    meta: {
      operation: response.operation,
      column: response.column,
      filteredRows: response.filtered_rows,
      source,
      datasetId: response.dataset_id,
      datasetName: response.filename,
    },
    warnings: [],
  };
}

export function normalizeAnalyticsResponse(
  response: AnalyticsResponse,
  source: 'live' | 'demo',
): NormalizedResult {
  return isGrouped(response)
    ? normalizeGroupedResult(response, source)
    : normalizeScalarResult(response, source);
}

/**
 * Normalize the agent's structured `results` object (AgentResponse.results).
 * The agent returns the analytics engine's shape directly for aggregate
 * plans, so the same normalization applies.
 */
export function normalizeAgentResults(
  results: Record<string, unknown>,
  datasetId: string,
  source: 'live' | 'demo',
): NormalizedResult | null {
  if (results && Array.isArray(results.results)) {
    const groupBy = typeof results.group_by === 'string' ? results.group_by : 'group';
    return normalizeGroupedResult(
      {
        dataset_id: datasetId,
        filename: String(results.filename ?? ''),
        operation: (results.operation as AnalyticsGroupedResult['operation']) ?? 'count',
        group_by: groupBy,
        column: (results.column as string | null) ?? null,
        filtered_rows: Number(results.filtered_rows ?? 0),
        result_count: Number(results.result_count ?? results.results.length),
        results: results.results as Record<string, unknown>[],
      },
      source,
    );
  }

  if (results && 'result' in results) {
    return normalizeScalarResult(
      {
        dataset_id: datasetId,
        filename: String(results.filename ?? ''),
        operation: (results.operation as 'sum') ?? 'count',
        column: (results.column as string | null) ?? null,
        filtered_rows: Number(results.filtered_rows ?? 0),
        result: toNumber(results.result),
      },
      source,
    );
  }

  return null;
}
