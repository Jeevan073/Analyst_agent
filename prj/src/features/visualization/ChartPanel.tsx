/**
 * ChartPanel — the universal visualization card.
 * Renders a NormalizedResult with: recommended chart type, compatible-type
 * switching (with explanations), title editing, legend/axis toggles,
 * table view, and add-to-dashboard.
 */

import { useMemo, useState } from 'react';
import type { ChartType, NormalizedResult } from '@/types/analysis';
import { CHART_LABELS, compatibleCharts, recommendCharts } from './chartLogic';
import { buildOption } from './buildOption';
import { EChart } from './EChart';
import { DataGrid } from '@/components/common/DataGrid';
import { Badge, DemoBadge } from '@/components/common/Badge';
import { useToast } from '@/components/common/Toast';
import { createDashboard, listDashboards, newCardId, registerChartPayload, saveDashboard } from '@/features/dashboard/dashboardModel';
import type { DashboardDraft } from '@/features/dashboard/dashboardModel';

interface ChartPanelProps {
  result: NormalizedResult;
  title?: string;
  onTitleChange?: (title: string) => void;
  compact?: boolean;
  actions?: React.ReactNode;
}

export function useChartOption(result: NormalizedResult, type: ChartType, showLegend: boolean) {
  return useMemo(() => {
    const option = buildOption(result, type);
    if (option.legend) {
      option.legend = { ...(option.legend as Record<string, unknown>), show: showLegend };
    }
    return option;
  }, [result, type, showLegend]);
}

export function ChartPanel({ result, title, onTitleChange, compact = false, actions }: ChartPanelProps) {
  const recommendations = useMemo(() => recommendCharts(result), [result]);
  const compatible = useMemo(() => compatibleCharts(result), [result]);

  const [chartType, setChartType] = useState<ChartType>(recommendations[0]?.type ?? 'table');
  // Keep the selection when it still fits; otherwise use the new best recommendation.
  const activeChartType = compatible.includes(chartType) ? chartType : (recommendations[0]?.type ?? 'table');
  const [showTable, setShowTable] = useState(false);
  const [showLegend, setShowLegend] = useState(true);
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(title ?? result.title);
  const { toast } = useToast();

  const option = useChartOption(result, activeChartType, showLegend);
  const effectiveTitle = onTitleChange ? (title ?? result.title) : draftTitle;

  const isDemo = result.meta.source === 'demo';

  function commitTitle() {
    setEditingTitle(false);
    const cleaned = draftTitle.trim();
    setDraftTitle(cleaned || result.title);
  }

  function handleAddToDashboard() {
    const dashboards = safeListDashboards();
    let draft: DashboardDraft;
    if (dashboards.length > 0) {
      draft = dashboards[0];
    } else {
      draft = createDashboard('My first dashboard', 'Collected analysis results');
    }
    const payloadKey = registerChartPayload({
      result: {
        kind: result.kind,
        title: result.title,
        value: result.value,
        labels: result.labels,
        series: result.series.map((series) => ({ name: series.name, values: [...series.values] })),
        isTimeSeries: result.isTimeSeries,
        meta: { ...result.meta },
        warnings: [...result.warnings],
      },
      chartType: activeChartType,
    });
    draft.cards.push({
      id: newCardId(),
      type: 'chart',
      size: 'md',
      title: effectiveTitle,
      chart: {
        result: {
          kind: result.kind,
          title: result.title,
          value: result.value,
          labels: result.labels,
          series: result.series.map((series) => ({ name: series.name, values: [...series.values] })),
          isTimeSeries: result.isTimeSeries,
          meta: { ...result.meta },
          warnings: [...result.warnings],
        },
        chartType: activeChartType,
        payloadKey,
      },
    });
    saveDashboard(draft);
    toast(`Added to dashboard “${draft.title}”`, 'success');
  }

  const tableColumns = ['category', ...result.series.map((series) => series.name)];
  const tableRows = useMemo(
    () =>
      result.labels.map((label, index) => {
        const row: Record<string, unknown> = { category: label };
        result.series.forEach((series) => {
          row[series.name] = series.values[index];
        });
        return row;
      }),
    [result],
  );
  const insights = useMemo(() => buildChartInsights(result), [result]);

  return (
    <section
      aria-label={`Chart: ${effectiveTitle}`}
      className="min-w-0 overflow-hidden rounded-xl border border-border bg-surface shadow-1"
    >
      {/* Header: title + provenance */}
      <header className="flex items-start justify-between gap-3 px-4 pt-3.5">
        <div className="min-w-0 flex-1">
          {editingTitle && onTitleChange ? (
            <input
              autoFocus
              value={draftTitle}
              onChange={(event) => setDraftTitle(event.target.value)}
              onBlur={commitTitle}
              onKeyDown={(event) => {
                if (event.key === 'Enter') commitTitle();
                if (event.key === 'Escape') {
                  setDraftTitle(title ?? result.title);
                  setEditingTitle(false);
                }
              }}
              aria-label="Chart title"
              className="w-full rounded border border-accent/50 bg-surface px-2 py-1 font-display text-[16px] text-text outline-none"
            />
          ) : (
            <h4
              className={`min-w-0 whitespace-normal break-words font-display text-[16px] leading-snug text-text line-clamp-2 ${onTitleChange ? 'cursor-text' : ''}`}
              title={onTitleChange ? 'Click to edit title' : undefined}
              onClick={onTitleChange ? () => setEditingTitle(true) : undefined}
            >
              {effectiveTitle}
            </h4>
          )}
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-text-3">
            {isDemo ? <DemoBadge /> : <Badge tone="positive">Live result</Badge>}
            <span className="mono-readout">
              {result.meta.operation ?? ''}
              {result.meta.column ? `(${result.meta.column})` : ''}
              {result.meta.groupBy ? ` by ${result.meta.groupBy}` : ''}
              {result.meta.dateGranularity ? ` (${result.meta.dateGranularity === 'day' ? 'daily' : `${result.meta.dateGranularity}ly`})` : ''}
            </span>
            {result.meta.filteredRows !== undefined && (
              <span className="mono-readout">· {result.meta.filteredRows.toLocaleString('en-US')} rows scanned</span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {actions}
          <button
            onClick={() => setShowTable((value) => !value)}
            aria-pressed={showTable}
            title={showTable ? 'Show chart' : 'Show data table'}
            className="flex size-8 items-center justify-center rounded-md text-text-3 hover:bg-surface-2 hover:text-text"
          >
            {showTable ? (
              <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d="M2 13.5 6 7l3 4 5-7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            ) : (
              <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                <rect x="2" y="2.5" width="12" height="11" rx="1" />
                <path d="M2 6h12M6 6v7.5" />
              </svg>
            )}
          </button>
          <button
            onClick={handleAddToDashboard}
            title="Add to dashboard"
            className="flex size-8 items-center justify-center rounded-md text-text-3 hover:bg-surface-2 hover:text-text"
          >
            <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <rect x="2" y="2" width="5" height="5" rx="1" />
              <rect x="9" y="2" width="5" height="5" rx="1" />
              <rect x="2" y="9" width="5" height="5" rx="1" />
              <path d="M11.5 9.5v4M9.5 11.5h4" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </header>

      {/* Chart type switcher with recommendation hint */}
      {!showTable && result.kind === 'series' && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 px-4" role="tablist" aria-label="Chart type">
          {compatible.map((type) => (
            <button
              key={type}
              role="tab"
              aria-selected={activeChartType === type}
              onClick={() => setChartType(type)}
              title={
                type === activeChartType
                  ? recommendations.find((r) => r.type === type)?.reason
                  : `Switch to ${CHART_LABELS[type]}`
              }
              className={`rounded-full border px-2.5 py-1 text-[12px] transition-colors ${
                activeChartType === type
                  ? 'border-accent bg-accent-soft font-medium text-accent'
                  : 'border-border text-text-2 hover:border-border-strong hover:text-text'
              }`}
            >
              {CHART_LABELS[type]}
            </button>
          ))}
          <button
            onClick={() => setShowLegend((value) => !value)}
            aria-pressed={showLegend}
            className="ml-auto rounded-full border border-border px-2.5 py-1 text-[12px] text-text-2 hover:border-border-strong"
          >
            Legend {showLegend ? 'on' : 'off'}
          </button>
        </div>
      )}

      {/* Recommendation note */}
      {!showTable && result.kind === 'series' && (
        <p className="px-4 pt-2 text-[12px] leading-snug text-text-3">
          <span className="font-medium text-copper">Why {CHART_LABELS[activeChartType]}:</span>{' '}
          {recommendations.find((r) => r.type === activeChartType)?.reason ??
            'A valid view of this data shape.'}
        </p>
      )}

      {/* Data-derived insight strip */}
      {!showTable && result.kind === 'series' && insights.length > 0 && (
        <div className="mx-4 mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2" aria-label="Chart insights">
          {insights.map((insight) => (
            <div key={insight.label} className="min-w-0 rounded-md border border-border/80 bg-surface-2/60 px-3 py-2">
              <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-text-3">{insight.label}</p>
              <p className="mt-0.5 truncate text-[13px] font-semibold tabular-nums text-text" title={insight.value}>{insight.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Body */}
      <div className="min-w-0 px-3 pb-4 pt-2">
        {result.kind === 'scalar' ? (
          <ScalarReadout result={result} />
        ) : showTable || activeChartType === 'table' ? (
          <DataGrid columns={tableColumns} rows={tableRows} maxRows={40} dense />
        ) : (
          <EChart
            option={option}
            height={compact ? 300 : 420}
            ariaLabel={`${CHART_LABELS[activeChartType]} chart of ${effectiveTitle}`}
          />
        )}
      </div>
    </section>
  );
}

function ScalarReadout({ result }: { result: NormalizedResult }) {
  return (
    <div className="grid-paper flex items-center justify-between rounded-md border border-border bg-surface-2/50 px-5 py-6">
      <div>
        <p className="mono-readout text-[11px] uppercase tracking-[0.1em] text-text-3">{result.title}</p>
        <p className="mt-1 font-display text-[38px] leading-none tabular-nums text-text">
          {result.value == null
            ? '—'
            : result.value.toLocaleString('en-US', { maximumFractionDigits: 2 })}
        </p>
        {result.meta.filteredRows !== undefined && (
          <p className="mt-2 text-[12px] text-text-3">
            from {result.meta.filteredRows.toLocaleString('en-US')} scanned rows
          </p>
        )}
      </div>
      <svg width="70" height="70" viewBox="0 0 70 70" fill="none" aria-hidden="true">
        <circle cx="35" cy="35" r="26" stroke="var(--border)" strokeDasharray="2 5" />
        <circle cx="35" cy="35" r="17" stroke="var(--measure)" strokeWidth="1.6" strokeDasharray="80 30" strokeLinecap="round" transform="rotate(-90 35 35)" />
        <circle cx="35" cy="35" r="3" fill="var(--measure)" />
      </svg>
    </div>
  );
}

function safeListDashboards(): DashboardDraft[] {
  try {
    return listDashboards();
  } catch {
    return [];
  }
}


interface ChartInsight {
  label: string;
  value: string;
}

function buildChartInsights(result: NormalizedResult): ChartInsight[] {
  if (result.kind !== 'series' || result.labels.length === 0 || result.series.length === 0) return [];
  const primary = result.series[0];
  const points = result.labels
    .map((label, index) => ({ label, value: primary.values[index] }))
    .filter((point): point is { label: string; value: number } =>
      typeof point.value === 'number' && Number.isFinite(point.value),
    );
  if (points.length === 0) return [];

  const highest = points.reduce((best, point) => point.value > best.value ? point : best);
  const lowest = points.reduce((best, point) => point.value < best.value ? point : best);
  const format = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 2 });
  const insights: ChartInsight[] = [
    { label: 'Highest', value: highest.label + ' · ' + format(highest.value) },
  ];
  if (points.length > 1 && lowest.label !== highest.label) {
    insights.push({ label: 'Lowest', value: lowest.label + ' · ' + format(lowest.value) });
  }
  return insights;
}
