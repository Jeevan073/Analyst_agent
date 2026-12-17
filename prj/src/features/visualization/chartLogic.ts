
/**
 * Chart logic — compatibility gating + recommendations.
 * A chart type is offered only when the normalized data can honestly
 * support the visualization.
 */

import type {
  ChartRecommendation,
  ChartType,
  NormalizedResult,
} from '@/types/analysis';

export const CHART_LABELS: Record<ChartType, string> = {
  bar: 'Bar',
  column: 'Column',
  hbar: 'Horizontal bar',
  line: 'Line',
  area: 'Area',
  pie: 'Pie',
  doughnut: 'Doughnut',
  scatter: 'Scatter',
  bubble: 'Bubble',
  histogram: 'Histogram',
  boxplot: 'Box plot',
  heatmap: 'Heatmap',
  treemap: 'Treemap',
  funnel: 'Funnel',
  waterfall: 'Waterfall',
  radar: 'Radar',
  combo: 'Combo',
  table: 'Table',
};

function isValidNumber(value: number | null): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Return chart types supported by the current NormalizedResult contract.
 */
export function compatibleCharts(result: NormalizedResult): ChartType[] {
  if (result.kind === 'scalar') {
    return ['table'];
  }

  const labelCount = result.labels.length;
  const series = result.series;

  // Invalid or empty data should fall back to a table.
  if (
    labelCount === 0 ||
    series.length === 0 ||
    !series.every((item) => item.values.length === labelCount) ||
    !series.some((item) => item.values.some(isValidNumber))
  ) {
    return ['table'];
  }

  const fits: ChartType[] = ['table', 'bar', 'column'];

  // Horizontal bars improve readability for larger category sets.
  if (labelCount >= 3) {
    fits.push('hbar');
  }

  // Time-series charts require chronological date labels.
  if (result.isTimeSeries) {
    fits.push('line', 'area');
  }

  const primaryValues = series[0].values.filter(isValidNumber);

  const nonNegative = primaryValues.every(
    (value) => value >= 0,
  );

  const positiveTotal =
    primaryValues.reduce((sum, value) => sum + value, 0) > 0;

  // Part-to-whole charts require one non-negative metric
  // and a small number of categories.
  if (
    series.length === 1 &&
    labelCount >= 2 &&
    labelCount <= 8 &&
    nonNegative &&
    positiveTotal &&
    !result.isTimeSeries
  ) {
    fits.push('pie', 'doughnut');
  }

  // Treemap requires a single non-negative metric.
  if (
    series.length === 1 &&
    nonNegative &&
    positiveTotal &&
    labelCount >= 2
  ) {
    fits.push('treemap');
  }

  return fits;
}

/**
 * Rank compatible charts and explain the top recommendation.
 */
export function recommendCharts(
  result: NormalizedResult,
): ChartRecommendation[] {
  if (result.kind === 'scalar') {
    return [
      {
        type: 'table',
        reason:
          'A single aggregate value is best shown as a KPI readout with its context.',
        score: 100,
      },
    ];
  }

  const compatible = compatibleCharts(result);
  const labelCount = result.labels.length;

  const scores = new Map<
    ChartType,
    { score: number; reason: string }
  >();

  // No usable chart data: retain the table fallback.
  if (
    compatible.length === 1 &&
    compatible[0] === 'table'
  ) {
    return [
      {
        type: 'table',
        reason:
          'There are no usable aligned numeric values for a chart, so the table is the safest view.',
        score: 100,
      },
    ];
  }

  // Time-series recommendation.
  if (
    result.isTimeSeries &&
    compatible.includes('line')
  ) {
    scores.set('line', {
      score: 98,
      reason:
        'Chronologically ordered date labels make a line chart suitable for showing trends.',
    });

    scores.set('area', {
      score: 86,
      reason:
        'An area chart emphasizes the magnitude of a trend over time.',
    });
  }

  // Many categories: horizontal bars are easier to read.
  else if (
    labelCount > 8 &&
    compatible.includes('hbar')
  ) {
    scores.set('hbar', {
      score: 96,
      reason:
        `${labelCount} categories are easier to read with horizontal bars.`,
    });

    if (compatible.includes('treemap')) {
      scores.set('treemap', {
        score: 78,
        reason:
          'A treemap provides a compact comparison of category values.',
      });
    }
  }

  // General category comparison.
  else {
    scores.set('column', {
      score: 94,
      reason:
        `${labelCount} categories can be compared clearly using columns.`,
    });

    scores.set('bar', {
      score: 90,
      reason:
        'Bars provide a straightforward comparison of category values.',
    });
  }

  // Part-to-whole recommendations.
  if (compatible.includes('pie')) {
    scores.set('pie', {
      score: 82,
      reason:
        'A small set of non-negative category values can show parts of a whole.',
    });

    scores.set('doughnut', {
      score: 80,
      reason:
        'A doughnut chart shows the share of each non-negative category.',
    });
  }

  // Return only compatible chart types.
  return compatible
    .map((type) => {
      const scored = scores.get(type);

      return {
        type,
        reason:
          scored?.reason ??
          (type === 'table'
            ? 'Shows the exact values in a compact grid.'
            : 'Provides an alternative view of the same category values.'),
        score: scored?.score ?? 50,
      };
    })
    .sort((a, b) => b.score - a.score);
}
