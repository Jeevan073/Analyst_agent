import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchEda } from '@/services/api/datasets';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { ErrorState, EmptyState } from '@/components/common/states';
import { OrbitalLoader } from '@/components/scientific/OrbitalLoader';
import { formatNumber } from '@/utils/format';
import { EdaSmartExplorer } from './EdaSmartExplorer';

export function EdaPanel({ datasetId }: { datasetId: string }) {
  const [bins, setBins] = useState(20);

  const query = useQuery({
    queryKey: ['eda', datasetId, bins],
    queryFn: () => fetchEda(datasetId, bins),
    staleTime: 60_000,
  });

  // Never render an EDA response for a different dataset than the one currently open.
  const data = query.data?.dataset_id === datasetId ? query.data : undefined;

  if (query.isLoading) {
    return <Card><CardBody className="flex items-center justify-center py-12">
      <OrbitalLoader tone="accent" label="Running exploratory analysis…" />
    </CardBody></Card>;
  }

  if (query.isError || !data) {
    return <Card><ErrorState
      title="Could not run exploratory analysis"
      message={query.error instanceof Error ? query.error.message : query.data ? 'The EDA response belongs to a different dataset. Retry to load the selected dataset.' : 'The EDA request failed.'}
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

      {data.identifier_column_count > 0 && <Card>
        <CardBody>
          <p className="text-sm font-medium">Identifier columns excluded from statistical analysis</p>
          <p className="mt-1 text-xs text-text-3">
            {data.identifier_columns.join(', ')} — these fields identify records and are not meaningful numeric measures or category distributions.
          </p>
        </CardBody>
      </Card>}

      <EdaSmartExplorer key={datasetId} data={data} bins={bins} onBinsChange={setBins} />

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
