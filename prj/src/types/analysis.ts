/**
 * Normalized frontend analysis model.
 * All visualization components consume this shape — never raw backend JSON.
 * `source` records where the numbers came from so demo data can always be
 * distinguished from live backend results.
 */

export type ResultSource = 'live' | 'demo';
export type DateGranularity = 'day' | 'week' | 'month' | 'quarter' | 'year';

export interface NormalizedSeries {
  name: string;
  values: (number | null)[];
}

export interface NormalizedResult {
  kind: 'scalar' | 'series';
  /** Human title, e.g. "Sum of revenue by region". */
  title: string;
  /** Scalar value when kind === 'scalar'. */
  value?: number | null;
  /** Category labels when kind === 'series'. */
  labels: string[];
  /** One or more numeric series aligned to `labels`. */
  series: NormalizedSeries[];
  /** True when labels were detected as dates and chronologically sorted. */
  isTimeSeries: boolean;
  meta: {
    operation?: string;
    column?: string | null;
    groupBy?: string | null;
    dateGranularity?: DateGranularity;
    filteredRows?: number;
    resultCount?: number;
    source: ResultSource;
    datasetId?: string;
    datasetName?: string;
  };
  warnings: string[];
}

/** What visualization forms this result can legitimately take. */
export type ChartType =
  | 'bar'
  | 'column'
  | 'hbar'
  | 'line'
  | 'area'
  | 'pie'
  | 'doughnut'
  | 'scatter'
  | 'bubble'
  | 'histogram'
  | 'boxplot'
  | 'heatmap'
  | 'treemap'
  | 'funnel'
  | 'waterfall'
  | 'radar'
  | 'combo'
  | 'table';

export interface ChartRecommendation {
  type: ChartType;
  /** Why this chart is suitable for this data shape. */
  reason: string;
  score: number;
}

export interface ChartSpec {
  type: ChartType;
  title: string;
  /** Optional axis configuration from the chart editor. */
  axes?: {
    xLabel?: string;
    yLabel?: string;
    showLegend: boolean;
  };
}
