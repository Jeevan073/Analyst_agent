/**
 * Chart logic — compatibility gating + recommendations.
 * A chart type is offered only when the data shape can honestly support it.
 */

import type { ChartRecommendation, ChartType, NormalizedResult } from '@/types/analysis';

interface CompatibilityContext {
  isTimeSeries: boolean;
  labelCount: number;
  seriesCount: number;
  hasNegative: boolean;
  isPartOfWhole: boolean;
}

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

/**
 * Which chart types fit this result?
 * Series results (labels + numeric values) are the core shape the analytics
 * engine produces; scalar results are best rendered as KPI readouts.
 */
export function compatibleCharts(result: NormalizedResult): ChartType[] {
  if (result.kind === 'scalar') return ['table'];

  const context: CompatibilityContext = {
    isTimeSeries: result.isTimeSeries,
    labelCount: result.labels.length,
    seriesCount: result.series.length,
    hasNegative: result.series.some((s) => s.values.some((v) => v !== null && v < 0)),
    isPartOfWhole: result.series.length === 1 && result.series[0].values.every((v) => v === null || v >= 0),
  };

  const fits: ChartType[] = ['table'];

  if (context.labelCount > 0) {
    fits.push('bar', 'column', 'treemap');
    if (context.labelCount >= 4) fits.push('hbar');
    if (context.isTimeSeries) fits.push('line', 'area');
    if (context.isPartOfWhole && context.labelCount <= 8 && !context.isTimeSeries) {
      fits.push('pie', 'doughnut', 'funnel');
    }
    if (context.labelCount >= 3 && context.labelCount <= 10 && result.series.length >= 2) {
      fits.push('radar', 'heatmap');
    }
    if (context.labelCount >= 3 && result.series.length >= 2) fits.push('combo');
    if (result.series.length === 1 && context.labelCount >= 3) {
      fits.push('histogram', 'waterfall');
    }
    if (context.seriesCount >= 1 && context.labelCount >= 5) fits.push('boxplot');
    if (result.series.length === 2 && context.labelCount >= 4) fits.push('scatter');
    if (result.series.length >= 3 && context.labelCount >= 4) fits.push('bubble');
  }

  return fits;
}

/**
 * Rank compatible charts and explain the top choice.
 */
export function recommendCharts(result: NormalizedResult): ChartRecommendation[] {
  if (result.kind === 'scalar') {
    return [
      {
        type: 'table',
        reason: 'A single aggregate value is best shown as a KPI readout with its context.',
        score: 100,
      },
    ];
  }

  const compatible = compatibleCharts(result);
  const labelCount = result.labels.length;

  const scores = new Map<ChartType, { score: number; reason: string }>();

  if (result.isTimeSeries) {
    scores.set('line', {
      score: 98,
      reason: `Labels are chronological dates — a line preserves the temporal order and reveals trend direction.`,
    });
    scores.set('area', { score: 88, reason: 'Area emphasizes cumulative magnitude over time.' });
  } else if (labelCount > 8) {
    scores.set('hbar', {
      score: 96,
      reason: `${labelCount} categories fit horizontal bars — labels stay readable without rotation.`,
    });
    scores.set('treemap', { score: 80, reason: 'Treemaps show relative share across many categories compactly.' });
  } else {
    scores.set('column', {
      score: 94,
      reason: `${labelCount} categories compare cleanly as columns with readable labels.`,
    });
    scores.set('bar', { score: 90, reason: 'Bars rank categories by magnitude for easy comparison.' });
  }

  if (scores.has('pie') || compatible.includes('pie')) {
    scores.set('doughnut', { score: 84, reason: 'Few positive categories sum to a whole — a doughnut shows each share.' });
  }
  if (compatible.includes('radar')) {
    scores.set('radar', { score: 70, reason: 'Multiple series over the same categories can be overlaid radially.' });
  }
  if (compatible.includes('scatter')) {
    scores.set('scatter', { score: 76, reason: 'Two aligned series can be examined for correlation.' });
  }
  if (compatible.includes('histogram')) {
    scores.set('histogram', { score: 68, reason: 'The value distribution across categories can be inspected.' });
  }

  return compatible
    .map((type) => {
      const scored = scores.get(type);
      return {
        type,
        reason:
          scored?.reason ??
          (type === 'table'
            ? 'Exact values in a compact grid.'
            : `A valid alternative view for this data shape.`),
        score: scored?.score ?? 50,
      };
    })
    .sort((a, b) => b.score - a.score);
}
