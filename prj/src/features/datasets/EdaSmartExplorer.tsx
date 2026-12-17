import { useMemo, useState } from 'react';
import type { EChartsCoreOption } from 'echarts/core';
import type { EdaResponse } from '@/types/api';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { EChart, chartTheme } from '@/features/visualization/EChart';

type Mode = 'histogram' | 'boxplot' | 'bar' | 'donut' | 'scatter' | 'heatmap' | 'line' | 'area' | 'groupedBar' | 'categoryBox';
type Aggregate = 'count' | 'sum' | 'mean' | 'median' | 'min' | 'max';

export function EdaSmartExplorer({ data, bins, onBinsChange }: { data: EdaResponse; bins: number; onBinsChange: (value: number) => void }) {
  const nums = data.numeric_summary.map(item => item.column);
  const cats = data.categorical_summary.filter(item => !data.date_columns.includes(item.column)).map(item => item.column);
  const dates = data.date_columns ?? [];
  const timeOfDayColumns = cats.filter(column => {
    const normalized = column.toLowerCase().replace(/[^a-z]/g, '');
    if (!['timeofday', 'daypart', 'periodofday'].includes(normalized)) return false;
    const values = data.categorical_summary.find(item => item.column === column)?.top_values.map(item => item.value.toLowerCase()) ?? [];
    return ['morning', 'afternoon', 'evening', 'night'].filter(value => values.includes(value)).length >= 2;
  });
  const [mode, setMode] = useState<Mode>(dates.length && nums.length ? 'line' : timeOfDayColumns.length && nums.length ? 'line' : cats.length && nums.length ? 'groupedBar' : nums.length > 1 ? 'scatter' : cats.length ? 'bar' : 'histogram');
  const [x, setX] = useState(nums[0] ?? '');
  const [y, setY] = useState(nums[1] ?? nums[0] ?? '');
  const [cat, setCat] = useState(cats[0] ?? '');
  const [date, setDate] = useState(dates[0] ?? '');
  const [timeOfDayColumn, setTimeOfDayColumn] = useState(timeOfDayColumns[0] ?? '');
  const [aggregate, setAggregate] = useState<Aggregate>('mean');

  const summary = data.numeric_summary.find(item => item.column === x);
  const dist = data.distributions[x];
  const category = data.categorical_summary.find(item => item.column === cat);
  const dateSeries = data.date_numeric_series?.find(item => item.date_column === date && item.value_column === x);
  const grouped = data.grouped_comparisons?.find(item => item.category_column === cat && item.value_column === x);
  const timeOfDayGrouped = data.grouped_comparisons?.find(item => item.category_column === timeOfDayColumn && item.value_column === x);
  const timeOfDayOrder = ['morning', 'afternoon', 'evening', 'night'];
  const timeOfDayGroups = [...(timeOfDayGrouped?.groups ?? [])].sort((a, b) => timeOfDayOrder.indexOf(a.category.toLowerCase()) - timeOfDayOrder.indexOf(b.category.toLowerCase()));

  const modes: Mode[] = [
    ...(nums.length ? ['histogram', 'boxplot'] as Mode[] : []),
    ...(cats.length ? ['bar', 'donut'] as Mode[] : []),
    ...(nums.length > 1 ? ['scatter', 'heatmap'] as Mode[] : []),
    ...(dates.length && nums.length || timeOfDayColumns.length && nums.length ? ['line', 'area'] as Mode[] : []),
    ...(cats.length && nums.length ? ['groupedBar', 'categoryBox'] as Mode[] : []),
  ];

  const option = useMemo<EChartsCoreOption>(() => {
    const theme = chartTheme();
    const axis = { axisLabel: { color: theme.text3 }, axisLine: { lineStyle: { color: theme.border } }, splitLine: { lineStyle: { color: theme.border, opacity: 0.45 } } };

    if (mode === 'histogram' && dist) return {
      grid: { left: 45, right: 20, top: 20, bottom: 45, containLabel: true },
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'category', data: dist.bins.map(bin => bin.from === null ? '—' : Number(bin.from.toFixed(2)).toString()), name: x, ...axis },
      yAxis: { type: 'value', name: 'Records', ...axis },
      series: [{ type: 'bar', data: dist.bins.map(bin => bin.count), itemStyle: { color: theme.accent } }],
    };
    if (mode === 'boxplot' && summary) return {
      tooltip: { trigger: 'item' }, xAxis: { type: 'category', data: [x], ...axis }, yAxis: { type: 'value', ...axis },
      series: [{ type: 'boxplot', data: [[summary.min, summary.q1, summary.median, summary.q3, summary.max]], itemStyle: { color: theme.surface, borderColor: theme.accent } }],
    };
    if ((mode === 'bar' || mode === 'donut') && category) {
      const values = category.top_values.slice(0, 12);
      return mode === 'bar'
        ? { grid: { left: 45, right: 20, bottom: 75, containLabel: true }, tooltip: { trigger: 'axis' }, xAxis: { type: 'category', data: values.map(value => value.value), axisLabel: { color: theme.text3, rotate: 25 } }, yAxis: { type: 'value', name: 'Records', ...axis }, series: [{ type: 'bar', data: values.map(value => value.count), itemStyle: { color: theme.accent } }] }
        : { tooltip: { trigger: 'item' }, legend: { bottom: 0, textStyle: { color: theme.text2 } }, series: [{ type: 'pie', radius: ['40%', '70%'], data: values.map(value => ({ name: value.value, value: value.count })) }] };
    }
    if (mode === 'scatter') {
      const points = data.numeric_sample.filter(row => row[x] !== null && row[y] !== null).map(row => [row[x], row[y]]);
      return { tooltip: { trigger: 'item' }, xAxis: { type: 'value', name: x, ...axis }, yAxis: { type: 'value', name: y, ...axis }, series: [{ type: 'scatter', data: points, symbolSize: 6, itemStyle: { color: theme.accent, opacity: 0.55 } }] };
    }
    if (mode === 'heatmap') {
      const columns = nums.slice(0, 12);
      const points: number[][] = [];
      columns.forEach((left, i) => {
        points.push([i, i, 1]);
        data.correlations.forEach(pair => {
          if (pair.column_x === left && columns.includes(pair.column_y)) {
            const j = columns.indexOf(pair.column_y);
            points.push([i, j, pair.correlation], [j, i, pair.correlation]);
          }
        });
      });
      return { tooltip: { position: 'top' }, grid: { left: 100, bottom: 90 }, xAxis: { type: 'category', data: columns, axisLabel: { color: theme.text2, rotate: 35 } }, yAxis: { type: 'category', data: columns, axisLabel: { color: theme.text2 } }, visualMap: { min: -1, max: 1, calculable: true, orient: 'horizontal', bottom: 0 }, series: [{ type: 'heatmap', data: points }] };
    }
    if ((mode === 'line' || mode === 'area') && (dateSeries || timeOfDayGroups.length)) {
      const trendLabels = dateSeries ? dateSeries.points.map(point => point.period.slice(0, 10)) : timeOfDayGroups.map(group => group.category);
      const trendValues = dateSeries ? dateSeries.points.map(point => point[aggregate]) : timeOfDayGroups.map(group => group[aggregate]);
      const trendInterval = dateSeries?.interval ?? 'time of day';
      return {
        tooltip: {
          trigger: 'axis',
          valueFormatter: (value: unknown) =>
            typeof value === 'number' && Number.isFinite(value)
              ? value.toFixed(2)
              : String(value ?? '—'),
        },
        // Extra right/bottom room prevents the axis title and rotated date labels
        // from being clipped by the chart container.
        grid: { left: 55, right: 40, top: 25, bottom: dateSeries ? 75 : 65, containLabel: true },
        xAxis: {
          type: 'category',
          boundaryGap: false,
          data: trendLabels,
          name: trendInterval,
          nameLocation: 'middle',
          nameGap: dateSeries ? 52 : 38,
          axisLabel: { color: theme.text3, rotate: dateSeries ? 25 : 0, hideOverlap: true },
        },
        yAxis: { type: 'value', name: aggregate === 'count' ? 'Records' : x + ' (' + aggregate + ')', ...axis },
        series: [{ type: 'line', smooth: true, data: trendValues, showSymbol: trendValues.length < 40, areaStyle: mode === 'area' ? { opacity: 0.22 } : undefined, itemStyle: { color: theme.accent } }],
      };
    }
    if (mode === 'groupedBar' && grouped) {
      return {
        tooltip: { trigger: 'axis' }, grid: { left: 60, right: 20, bottom: 85, containLabel: true },
        xAxis: { type: 'category', data: grouped.groups.map(group => group.category), axisLabel: { color: theme.text3, rotate: 25 } },
        yAxis: { type: 'value', name: aggregate === 'count' ? 'Records' : x, ...axis },
        series: [{ type: 'bar', data: grouped.groups.map(group => group[aggregate]), itemStyle: { color: theme.accent } }],
      };
    }
    if (mode === 'categoryBox' && grouped) {
      return {
        tooltip: { trigger: 'item' }, grid: { left: 60, right: 20, bottom: 85, containLabel: true },
        xAxis: { type: 'category', data: grouped.groups.map(group => group.category), axisLabel: { color: theme.text3, rotate: 25 } },
        yAxis: { type: 'value', name: x, ...axis },
        series: [{ type: 'boxplot', data: grouped.groups.map(group => group.box), itemStyle: { color: theme.surface, borderColor: theme.accent } }],
      };
    }
    return {};
  }, [mode, dist, summary, category, x, y, data.numeric_sample, data.correlations, nums, dateSeries, grouped, aggregate]);

  if (!modes.length) return null;
  const cls = 'mt-1 w-full rounded border border-border bg-surface-2 px-3 py-2 text-sm text-text';
  const recommendation = dates.length && nums.length ? 'Line or area: compare a numeric measure over calendar time.' : timeOfDayColumns.length && nums.length ? 'Line or area: compare a numeric measure across Morning → Afternoon → Evening → Night.' : cats.length && nums.length ? 'Grouped bar or box plot: compare a numeric measure across categories.' : nums.length > 1 ? 'Scatter or correlation heatmap: inspect relationships between numeric measures.' : cats.length ? 'Bar or donut: compare category frequencies.' : 'Histogram or box plot: inspect a numeric distribution.';

  return <Card instrument>
    <CardHeader title="Smart visualization explorer" subtitle="Chart options adapt to the selected dataset and column types." />
    <CardBody>
      <p className="mb-3 text-xs text-text-3">{recommendation}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-xs text-text-2">Chart type
          <select className={cls} value={mode} onChange={event => setMode(event.target.value as Mode)}>
            {modes.map(item => <option key={item} value={item}>{({
              histogram: 'Histogram', boxplot: 'Box plot', bar: 'Category bar', donut: 'Donut',
              scatter: 'Scatter plot', heatmap: 'Correlation heatmap', line: timeOfDayColumns.length && !dates.length ? 'Time-of-day trend (line)' : 'Time trend (line)',
              area: timeOfDayColumns.length && !dates.length ? 'Time-of-day trend (area)' : 'Time trend (area)', groupedBar: 'Grouped comparison (bar)', categoryBox: 'Category comparison (box plot)',
            })[item]}</option>)}
          </select>
        </label>
        {['histogram', 'boxplot', 'scatter', 'line', 'area', 'groupedBar', 'categoryBox'].includes(mode) && <label className="text-xs text-text-2">Numeric column
          <select className={cls} value={x} onChange={event => setX(event.target.value)}>{nums.map(value => <option key={value}>{value}</option>)}</select>
        </label>}
        {mode === 'scatter' && <label className="text-xs text-text-2">Y column
          <select className={cls} value={y} onChange={event => setY(event.target.value)}>{nums.filter(value => value !== x).map(value => <option key={value}>{value}</option>)}</select>
        </label>}
        {['bar', 'donut', 'groupedBar', 'categoryBox'].includes(mode) && <label className="text-xs text-text-2">Category column
          <select className={cls} value={cat} onChange={event => setCat(event.target.value)}>{cats.map(value => <option key={value}>{value}</option>)}</select>
        </label>}
        {['line', 'area'].includes(mode) && dates.length > 0 && <label className="text-xs text-text-2">Date column
          <select className={cls} value={date} onChange={event => setDate(event.target.value)}>{dates.map(value => <option key={value}>{value}</option>)}</select>
        </label>}
        {['line', 'area'].includes(mode) && dates.length === 0 && timeOfDayColumns.length > 0 && <label className="text-xs text-text-2">Time-of-day column
          <select className={cls} value={timeOfDayColumn} onChange={event => setTimeOfDayColumn(event.target.value)}>{timeOfDayColumns.map(value => <option key={value}>{value}</option>)}</select>
        </label>}
        {['line', 'area', 'groupedBar'].includes(mode) && <label className="text-xs text-text-2">Aggregation
          <select className={cls} value={aggregate} onChange={event => setAggregate(event.target.value as Aggregate)}>
            <option value="count">Count</option><option value="sum">Sum</option><option value="mean">Average</option><option value="median">Median</option><option value="min">Minimum</option><option value="max">Maximum</option>
          </select>
        </label>}
        {mode === 'histogram' && <label className="text-xs text-text-2">Histogram bins
          <select className={cls} value={bins} onChange={event => onBinsChange(Number(event.target.value))}>{[5, 10, 15, 20, 30, 40, 50].map(value => <option key={value}>{value}</option>)}</select>
        </label>}
      </div>
      {(mode === 'line' || mode === 'area') && !dateSeries && !timeOfDayGroups.length && <p className="mt-3 text-xs text-text-3">No usable date or time-of-day series was found for this selection.</p>}
      {(['groupedBar', 'categoryBox'].includes(mode)) && !grouped && <p className="mt-3 text-xs text-text-3">No category-and-number groups are available for this selection.</p>}
      <EChart option={option} height={360} ariaLabel={mode + ' chart'} />
      <p className="mt-2 text-xs text-text-3">
        {mode === 'scatter' ? 'Scatter uses up to 1,000 actual rows; rows missing either value are excluded.' :
          mode === 'heatmap' ? 'Pearson correlation for up to 12 numeric columns. Diagonal values are 1.' :
          mode === 'bar' || mode === 'donut' ? 'Actual frequency counts for the most common category values.' :
          mode === 'boxplot' ? 'Five-number summary: minimum, Q1, median, Q3 and maximum.' :
          mode === 'line' || mode === 'area' ? dateSeries ? 'Actual values aggregated by ' + dateSeries.interval + '; choose count, sum, average, median, minimum or maximum.' : 'Actual values aggregated in Morning → Afternoon → Evening → Night order; choose count, sum, average, median, minimum or maximum.' :
          mode === 'groupedBar' ? 'Actual numeric aggregates for the most frequent categories; choose count, sum, average, median, minimum or maximum.' :
          mode === 'categoryBox' ? 'Five-number summaries calculated separately for each category.' :
          'Actual frequency distribution of the selected numeric column.'}
      </p>
      {summary && ['histogram', 'boxplot', 'scatter'].includes(mode) && <p className="mt-2 text-xs text-text-2">{x}: mean {summary.mean ?? '—'} · median {summary.median ?? '—'} · valid rows {summary.count}</p>}
    </CardBody>
  </Card>;
}
