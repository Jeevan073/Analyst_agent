import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { EChartsCoreOption } from 'echarts/core';
import { fetchEda } from '@/services/api/datasets';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { ErrorState, EmptyState } from '@/components/common/states';
import { OrbitalLoader } from '@/components/scientific/OrbitalLoader';
import { formatNumber } from '@/utils/format';
import { EChart, chartTheme } from '@/features/visualization/EChart';

type ViewMode = 'histogram' | 'boxplot';

export function EdaPanel({ datasetId }: { datasetId: string }) {
  const [selectedColumn, setSelectedColumn] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('histogram');
  const [bins, setBins] = useState(20);

  const query = useQuery({
    queryKey: ['eda', datasetId, bins],
    queryFn: () => fetchEda(datasetId, bins),
    staleTime: 60_000,
  });

  const data = query.data;
  const activeColumn = selectedColumn && data?.numeric_summary.some((item) => item.column === selectedColumn)
    ? selectedColumn
    : data?.numeric_summary[0]?.column ?? '';

  const summary = data?.numeric_summary.find((item) => item.column === activeColumn);
  const distribution = data?.distributions[activeColumn];

  const chartOption = useMemo<EChartsCoreOption>(() => {
    const theme = chartTheme();
    const axis = {
      axisLine: { lineStyle: { color: theme.border } },
      axisLabel: { color: theme.text3, fontSize: 10, fontFamily: 'IBM Plex Mono, monospace' },
    };
    if (viewMode === 'histogram' && distribution) {
      return {
        grid: { left: 18, right: 18, top: 24, bottom: 42, containLabel: true },
        tooltip: {
          trigger: 'axis',
          backgroundColor: theme.surface,
          borderColor: theme.border,
          textStyle: { color: theme.text, fontFamily: 'IBM Plex Mono, monospace', fontSize: 11 },
          formatter: (items: unknown) => {
            const item = Array.isArray(items) ? items[0] as { dataIndex: number; value: number } : null;
            if (!item) return '';
            const bin = distribution.bins[item.dataIndex];
            return `${formatNumber(bin.from ?? 0)} – ${formatNumber(bin.to ?? 0)}<br/>${formatNumber(bin.count)} records`;
          },
        },
        xAxis: {
          type: 'category',
          data: distribution.bins.map((bin) => bin.from === null ? '—' : formatNumber(bin.from)),
          name: activeColumn,
          nameLocation: 'middle',
          nameGap: 28,
          ...axis,
        },
        yAxis: {
          type: 'value',
          name: 'Records',
          nameTextStyle: { color: theme.text3, fontSize: 10 },
          axisLabel: { color: theme.text3, fontSize: 10 },
          splitLine: { lineStyle: { color: theme.border, opacity: 0.55 } },
        },
        series: [{
          type: 'bar',
          data: distribution.bins.map((bin) => bin.count),
          barMaxWidth: 42,
          itemStyle: { color: theme.accent, borderRadius: [4, 4, 0, 0] },
          emphasis: { itemStyle: { color: theme.measure } },
        }],
      };
    }
    if (summary) {
      return {
        grid: { left: 22, right: 22, top: 24, bottom: 36, containLabel: true },
        tooltip: {
          trigger: 'item',
          backgroundColor: theme.surface,
          borderColor: theme.border,
          textStyle: { color: theme.text, fontSize: 11 },
          formatter: () => `Min: ${formatNumber(summary.min ?? 0)}<br/>Q1: ${formatNumber(summary.q1 ?? 0)}<br/>Median: ${formatNumber(summary.median ?? 0)}<br/>Q3: ${formatNumber(summary.q3 ?? 0)}<br/>Max: ${formatNumber(summary.max ?? 0)}`,
        },
        xAxis: { type: 'category', data: [activeColumn], ...axis },
        yAxis: {
          type: 'value',
          axisLabel: { color: theme.text3, fontSize: 10 },
          splitLine: { lineStyle: { color: theme.border, opacity: 0.55 } },
        },
        series: [{
          type: 'boxplot',
          data: [[summary.min, summary.q1, summary.median, summary.q3, summary.max]],
          itemStyle: { color: theme.surface, borderColor: theme.accent, borderWidth: 2 },
          emphasis: { itemStyle: { borderColor: theme.measure } },
        }],
      };
    }
    return {};
  }, [activeColumn, distribution, summary, viewMode]);

  if (query.isLoading) {
    return <Card><CardBody className="flex items-center justify-center py-12">
      <OrbitalLoader tone="accent" label="Running exploratory analysis…" />
    </CardBody></Card>;
  }

  if (query.isError || !data) {
    return <Card><ErrorState
      title="Could not run exploratory analysis"
      message={query.error instanceof Error ? query.error.message : 'The EDA request failed.'}
      onRetry={() => query.refetch()}
    /></Card>;
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card><CardBody><p className="text-xs text-text-3">Rows analyzed</p><p className="mono-readout mt-1 text-xl">{formatNumber(data.row_count)}</p></CardBody></Card>
        <Card><CardBody><p className="text-xs text-text-3">Numeric columns</p><p className="mono-readout mt-1 text-xl">{data.numeric_column_count}</p></CardBody></Card>
        <Card><CardBody><p className="text-xs text-text-3">Categorical columns</p><p className="mono-readout mt-1 text-xl">{data.categorical_column_count}</p></CardBody></Card>
        <Card><CardBody><p className="text-xs text-text-3">Missing cells</p><p className="mono-readout mt-1 text-xl">{formatNumber(data.missing_cell_count)}</p></CardBody></Card>
      </div>

      <Card instrument>
        <CardHeader title="Explore a numerical column" subtitle="Choose a field and switch between its frequency distribution and five-number box summary." />
        <CardBody>
          {data.numeric_summary.length === 0 ? (
            <EmptyState title="No numeric columns" description="This dataset has no numeric columns to visualize." showField={false} />
          ) : (
            <>
              <div className="flex flex-wrap items-end gap-3">
                <label className="min-w-[220px] flex-1 text-xs text-text-2">
                  Numerical column
                  <select value={activeColumn} onChange={(event) => setSelectedColumn(event.target.value)} className="mt-1.5 w-full rounded-md border border-border bg-surface-2 px-3 py-2 text-sm text-text outline-none focus:border-accent">
                    {data.numeric_summary.map((item) => <option key={item.column} value={item.column}>{item.column}</option>)}
                  </select>
                </label>
                <div className="flex rounded-md border border-border p-1" role="group" aria-label="Distribution chart type">
                  <button type="button" onClick={() => setViewMode('histogram')} aria-pressed={viewMode === 'histogram'} className={`rounded px-3 py-2 text-xs ${viewMode === 'histogram' ? 'bg-accent-soft text-accent' : 'text-text-2 hover:text-text'}`}>Histogram</button>
                  <button type="button" onClick={() => setViewMode('boxplot')} aria-pressed={viewMode === 'boxplot'} className={`rounded px-3 py-2 text-xs ${viewMode === 'boxplot' ? 'bg-accent-soft text-accent' : 'text-text-2 hover:text-text'}`}>Box plot</button>
                </div>
                {viewMode === 'histogram' && (
                  <label className="text-xs text-text-2">
                    Histogram bins
                    <select value={bins} onChange={(event) => setBins(Number(event.target.value))} className="mt-1.5 block rounded-md border border-border bg-surface-2 px-3 py-2 text-sm text-text outline-none focus:border-accent">
                      {[5, 10, 15, 20, 30, 40, 50].map((value) => <option key={value} value={value}>{value}</option>)}
                    </select>
                  </label>
                )}
              </div>
              {summary && (
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {[
                    ['Mean', summary.mean], ['Median', summary.median], ['Std dev', summary.std],
                    ['Minimum', summary.min], ['Maximum', summary.max],
                  ].map(([label, value]) => (
                    <div key={String(label)} className="rounded-md border border-border bg-surface-2/50 p-3">
                      <p className="text-[11px] text-text-3">{label}</p>
                      <p className="mono-readout mt-1 text-sm text-text">{value === null ? '—' : formatNumber(Number(value))}</p>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-3">
                <EChart option={chartOption} height={330} ariaLabel={`${viewMode} for ${activeColumn}`} />
              </div>
              <p className="text-xs text-text-3">
                {viewMode === 'histogram'
                  ? 'Each bar shows how many records fall within a value interval. Change the bin count to adjust the level of detail.'
                  : 'The box shows the interquartile range (Q1–Q3), the center line is the median, and whiskers show the observed minimum and maximum.'}
              </p>
            </>
          )}
        </CardBody>
      </Card>

      <Card instrument>
        <CardHeader title="Numerical analysis" subtitle="Statistical summaries for every numeric column" />
        <CardBody>
          {data.numeric_summary.length === 0 ? <EmptyState title="No numeric columns" description="This dataset has no numeric columns to summarize." showField={false} /> : (
            <div className="overflow-x-auto"><table className="w-full min-w-max text-left text-sm">
              <thead><tr className="border-b border-border text-text-3">
                {['Column','Count','Mean','Median','Std dev','Min','Q1','Q3','Max','Skew'].map(x => <th key={x} className="px-2 py-2 font-medium">{x}</th>)}
              </tr></thead>
              <tbody>{data.numeric_summary.map(row => <tr key={row.column} className="border-b border-border/60">
                <td className="px-2 py-2 font-mono">{row.column}</td>
                {[row.count,row.mean,row.median,row.std,row.min,row.q1,row.q3,row.max,row.skewness].map((v,i) => <td key={i} className="mono-readout px-2 py-2 text-text-2">{v === null ? '—' : typeof v === 'number' ? Number(v.toFixed(3)).toLocaleString() : v}</td>)}
              </tr>)}</tbody>
            </table></div>
          )}
        </CardBody>
      </Card>

      <Card instrument>
        <CardHeader title="Outlier screening" subtitle="IQR rule: values below Q1 − 1.5×IQR or above Q3 + 1.5×IQR" />
        <CardBody>
          {data.outlier_summary.length === 0 ? <EmptyState title="No numeric columns to screen" description="Add or select a dataset with numeric columns to inspect outliers." showField={false} /> : (
            <div className="space-y-2">{data.outlier_summary.map(row => <div key={row.column} className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 py-2 last:border-0">
              <span className="font-mono text-sm">{row.column}</span>
              <div className="flex items-center gap-3 text-sm text-text-2"><span>{formatNumber(row.outlier_count)} flagged</span><Badge tone={row.outlier_count ? 'caution' : 'positive'}>{row.outlier_percentage}%</Badge></div>
            </div>)}</div>
          )}
          <p className="mt-3 text-xs text-text-3">Outliers are flagged for review only; EDA never changes your dataset.</p>
        </CardBody>
      </Card>

      <Card instrument>
        <CardHeader title="Strongest numeric correlations" subtitle="Pearson correlation; values close to −1 or +1 indicate stronger linear relationships" />
        <CardBody>
          {data.correlations.length === 0 ? <EmptyState title="Not enough numeric columns" description="At least two numeric columns are needed for correlation analysis." showField={false} /> : (
            <div className="space-y-2">{data.correlations.slice(0, 15).map(row => <div key={row.column_x + row.column_y} className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 py-2 last:border-0">
              <span className="text-sm"><span className="font-mono">{row.column_x}</span><span className="px-2 text-text-3">↔</span><span className="font-mono">{row.column_y}</span></span>
              <Badge tone={Math.abs(row.correlation) >= 0.7 ? 'accent' : 'neutral'}>{row.correlation.toFixed(3)}</Badge>
            </div>)}</div>
          )}
        </CardBody>
      </Card>

      <Card instrument>
        <CardHeader title="Categorical analysis" subtitle="Top 20 values per categorical column" />
        <CardBody>
          {data.categorical_summary.length === 0 ? <EmptyState title="No categorical columns" description="This dataset does not contain categorical columns to summarize." showField={false} /> : (
            <div className="grid gap-4 md:grid-cols-2">{data.categorical_summary.map(column => <div key={column.column} className="rounded-md border border-border p-3">
              <div className="mb-2 flex items-center justify-between gap-2"><span className="font-mono text-sm">{column.column}</span><span className="text-xs text-text-3">{formatNumber(column.unique)} unique</span></div>
              <div className="space-y-1.5">{column.top_values.slice(0, 8).map(item => <div key={item.value} className="flex justify-between gap-3 text-xs"><span className="truncate text-text-2">{item.value}</span><span className="mono-readout">{formatNumber(item.count)}</span></div>)}</div>
            </div>)}</div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
