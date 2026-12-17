/**
 * ProfilePanel — per-column statistics with type-aware mini visualizations
 * (missing-value severity bars and numeric min–max range strips).
 */

import type { DatasetProfile, ProfileColumn } from '@/types/api';
import { Badge } from '@/components/common/Badge';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { DataGrid } from '@/components/common/DataGrid';
import { formatBytes, formatNumber, formatPercent } from '@/utils/format';

function typeTone(dataType: string): 'neutral' | 'accent' | 'ai' | 'positive' {
  if (/int|float|double|decimal/i.test(dataType)) return 'accent';
  if (/date|time/i.test(dataType)) return 'ai';
  if (/bool/i.test(dataType)) return 'positive';
  return 'neutral';
}

function MissingBar({ percentage }: { percentage: number }) {
  const severity = percentage === 0 ? 'positive' : percentage < 10 ? 'measure' : 'caution';
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
        <div
          className={`h-full rounded-full ${
            severity === 'positive' ? 'bg-positive' : severity === 'measure' ? 'bg-measure' : 'bg-caution'
          }`}
          style={{ width: `${Math.min(percentage, 100)}%` }}
        />
      </div>
      <span className="mono-readout text-[11px] text-text-3">{formatPercent(percentage)}</span>
    </div>
  );
}

function ColumnCard({ column }: { column: ProfileColumn }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4 shadow-1">
      <div className="flex items-center justify-between gap-2">
        <h4 className="truncate font-mono text-[13px] font-medium text-text">{column.column_name}</h4>
        <Badge tone={typeTone(column.data_type)}>{column.data_type}</Badge>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[13px]">
        <div className="flex justify-between gap-2">
          <dt className="text-text-3">Unique</dt>
          <dd className="tabular-nums text-text">{formatNumber(column.unique_values)}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-text-3">Missing</dt>
          <dd className="tabular-nums text-text">{formatNumber(column.missing_values)}</dd>
        </div>
      </dl>

      <div className="mt-2.5">
        <p className="text-[11px] text-text-3">Missing share</p>
        <div className="mt-1">
          <MissingBar percentage={column.missing_percentage} />
        </div>
      </div>

      {column.minimum !== null && column.maximum !== null && (
        <div className="mt-3 border-t border-border/70 pt-2.5">
          <p className="text-[11px] text-text-3">Observed range</p>
          <div className="mono-readout mt-1 flex items-center justify-between text-[11px] text-text-2">
            <span>{column.minimum}</span>
            <svg width="52" height="6" viewBox="0 0 52 6" aria-hidden="true">
              <line x1="0" y1="3" x2="52" y2="3" stroke="var(--border-strong)" />
              <circle cx="4" cy="3" r="2" fill="var(--accent)" />
              <circle cx="48" cy="3" r="2" fill="var(--accent)" />
              <line x1="6" y1="3" x2="46" y2="3" stroke="var(--accent)" strokeOpacity="0.5" />
            </svg>
            <span>{column.maximum}</span>
          </div>
        </div>
      )}

      {column.sample_values.length > 0 && (
        <div className="mt-3 border-t border-border/70 pt-2.5">
          <p className="text-[11px] text-text-3">Samples</p>
          <p className="mono-readout mt-1 truncate text-[11px] text-text-2" title={column.sample_values.join(', ')}>
            {column.sample_values.join(' · ')}
          </p>
        </div>
      )}
    </div>
  );
}

export function ProfilePanel({
  profile,
  summaryOnly = false,
}: {
  profile: DatasetProfile;
  summaryOnly?: boolean;
}) {
  const typeCounts = profile.columns.reduce<Record<string, number>>((counts, column) => {
    const family = /int|float|double|decimal/i.test(column.data_type)
      ? 'numeric'
      : /date|time/i.test(column.data_type)
        ? 'datetime'
        : /bool/i.test(column.data_type)
          ? 'boolean'
          : 'text';
    counts[family] = (counts[family] ?? 0) + 1;
    return counts;
  }, {});

  const totalMissing = profile.columns.reduce((sum, column) => sum + column.missing_values, 0);

  return (
    <div className="space-y-5">
      <Card instrument>
        <CardHeader
          title="Data quality indicator"
          subtitle={profile.quality.label + " · completeness 50%, uniqueness 30%, formatting 20%"}
          actions={<Badge tone={profile.quality.score >= 90 ? 'positive' : profile.quality.score >= 70 ? 'measure' : 'caution'}>{profile.quality.score}/100</Badge>}
        />
        <CardBody>
          <div className="grid gap-3 sm:grid-cols-3">
            {([
              ['Completeness', profile.quality.dimensions.completeness],
              ['Uniqueness', profile.quality.dimensions.uniqueness],
              ['Text formatting', profile.quality.dimensions.formatting],
            ] as const).map(([label, score]) => (
              <div key={label} className="rounded-md border border-border bg-surface-2/60 px-3 py-2.5">
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="text-text-2">{label}</span>
                  <span className="mono-readout text-text">{score}%</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3">
                  <div className="h-full rounded-full bg-copper" style={{ width: `${score}%` }} />
                </div>
              </div>
            ))}
          </div>
          {profile.quality.issues.length > 0 ? (
            <ul className="mt-3 space-y-1.5 text-[12px] text-text-2">
              {profile.quality.issues.map((issue) => (
                <li key={issue.type}>• {issue.message}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[12px] text-positive">No missing cells, duplicate rows or text-whitespace issues detected.</p>
          )}
          <p className="mt-3 text-[11px] text-text-3">
            This is a rule-based indicator, not a measure of statistical accuracy. Outliers are not penalized automatically.
          </p>
        </CardBody>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card instrument className="lg:col-span-2">
          <CardHeader title="Column-level statistics" subtitle="Computed by the backend profiling service" />
          <CardBody>
            <div className="overflow-hidden rounded-md border border-border">
              <div className="overflow-x-auto">
                <table className="w-full min-w-max text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-border bg-surface-2">
                      <th scope="col" className="mono-readout px-3 py-2 font-medium text-text-2">Column</th>
                      <th scope="col" className="mono-readout px-3 py-2 font-medium text-text-2">Type</th>
                      <th scope="col" className="mono-readout px-3 py-2 font-medium text-text-2">Missing</th>
                      <th scope="col" className="mono-readout px-3 py-2 font-medium text-text-2">Unique</th>
                      <th scope="col" className="mono-readout px-3 py-2 font-medium text-text-2">Min / Max</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profile.columns.map((column) => (
                      <tr key={column.column_name} className="border-b border-border/60 last:border-0 hover:bg-surface-2/60">
                        <td className="px-3 py-2 font-mono text-[12.5px] text-text">{column.column_name}</td>
                        <td className="px-3 py-2">
                          <Badge tone={typeTone(column.data_type)}>{column.data_type}</Badge>
                        </td>
                        <td className="px-3 py-2"><MissingBar percentage={column.missing_percentage} /></td>
                        <td className="px-3 py-2 tabular-nums text-text">{formatNumber(column.unique_values)}</td>
                        <td className="mono-readout px-3 py-2 text-[11px] text-text-2">
                          {column.minimum !== null && column.maximum !== null
                            ? `${column.minimum} → ${column.maximum}`
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Card instrument>
            <CardHeader title="Shape summary" />
            <CardBody className="space-y-2.5 text-[13px]">
              {[
                { label: 'Total rows', value: profile.total_rows.toLocaleString('en-US') },
                { label: 'Total columns', value: String(profile.total_columns) },
                { label: 'Missing cells', value: `${formatNumber(totalMissing)} of ${formatNumber(profile.total_rows * profile.total_columns)}` },
                { label: 'Duplicate rows', value: profile.duplicate_rows.toLocaleString('en-US') },
                { label: 'In-memory size', value: formatBytes(profile.memory_usage_bytes) },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3">
                  <span className="text-text-3">{row.label}</span>
                  <span className="mono-readout text-text">{row.value}</span>
                </div>
              ))}
            </CardBody>
          </Card>

          <Card instrument>
            <CardHeader title="Type composition" />
            <CardBody>
              <div className="space-y-2">
                {Object.entries(typeCounts).map(([family, count]) => (
                  <div key={family} className="flex items-center gap-2.5">
                    <span className="w-16 text-[13px] capitalize text-text-2">{family}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
                      <div
                        className="h-full rounded-full bg-copper"
                        style={{ width: `${(count / profile.total_columns) * 100}%` }}
                      />
                    </div>
                    <span className="mono-readout w-6 text-right text-[11px] text-text-3">{count}</span>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
        </div>
      </div>

      {!summaryOnly && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {profile.columns.map((column) => (
            <ColumnCard key={column.column_name} column={column} />
          ))}
        </div>
      )}
    </div>
  );
}

export function PreviewPanel({ profile }: { profile: DatasetProfile }) {
  const columns = profile.columns.map((column) => column.column_name);
  return (
    <Card instrument>
      <CardHeader
        title="Dataset preview"
        subtitle="First rows exactly as returned by the profiling service"
      />
      <CardBody>
        <DataGrid columns={columns} rows={profile.preview} maxRows={20} dense />
        {profile.total_rows > profile.preview.length && (
          <p className="mt-2.5 text-xs text-text-3">
            Showing {profile.preview.length} of {profile.total_rows.toLocaleString('en-US')} rows — the
            backend profiler returns a bounded preview.
          </p>
        )}
      </CardBody>
    </Card>
  );
}
