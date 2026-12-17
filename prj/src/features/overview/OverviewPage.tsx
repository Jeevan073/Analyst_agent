/**
 * Overview — the presentation experience.
 * "From raw data to real intelligence." Hero + pipeline diagram, dataset
 * status, recent datasets/dashboards, quick actions, AI analyst entry.
 */

import { Link, useNavigate } from 'react-router-dom';
import { DataJourney } from '@/components/scientific/DataJourney';
import { ConvergenceField } from '@/components/scientific/ConvergenceField';
import { StatCard } from '@/components/common/StatCard';
import { Badge, DemoBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { formatDate, formatBytes } from '@/utils/format';
import { useDatasetStore } from '@/stores/datasets';
import { effectiveMode, connectionStatus } from '@/services/api/mode';
import type { DashboardDraft } from '@/features/dashboard/dashboardModel';
import { listDashboards } from '@/features/dashboard/dashboardModel';

export default function OverviewPage() {
  const navigate = useNavigate();
  const { datasets, activeDatasetId } = useDatasetStore();
  const dashboards: DashboardDraft[] = listDashboards();
  const isDemo = effectiveMode() === 'demo';
  const backendOnline = connectionStatus() === 'online';

  const activeDataset = datasets.find((d) => d.dataset_id === activeDatasetId) ?? null;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
      {/* ============ HERO ============ */}
      <section className="grid-paper relative mt-6 overflow-hidden rounded-xl border border-border bg-surface px-6 pb-6 pt-8 shadow-1 sm:px-10">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--accent)] to-transparent opacity-40" />
        <div className="flex flex-col gap-8 lg:flex-row lg:items-center">
          <div className="max-w-md">
            <p className="mono-readout text-[11px] uppercase tracking-[0.16em] text-copper">
              AI Data Analyst Agent
            </p>
            <h2 className="mt-3 font-display text-[34px] leading-[1.12] text-text sm:text-[40px]">
              From raw data
              <br />
              to real intelligence.
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-text-2">
              Meridian measures your data the way an instrument measures a signal:
              profile it, understand it, question it in plain language, and compose
              the results into dashboards you can present.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button size="lg" onClick={() => navigate('/analyst')}>
                <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                  <circle cx="8" cy="8" r="6.4" />
                  <circle cx="8" cy="8" r="2" fill="currentColor" stroke="none" />
                </svg>
                Ask the AI Analyst
              </Button>
              <Button size="lg" variant="secondary" onClick={() => navigate('/datasets')}>
                {datasets.length === 0 ? 'Upload a dataset' : 'Manage datasets'}
              </Button>
            </div>
            {isDemo && (
              <p className="mt-4 flex items-center gap-2 text-[13px] text-measure">
                <DemoBadge />
                <span>Backend is offline — the workspace is running on clearly labeled sample data.</span>
              </p>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <DataJourney />
          </div>
        </div>
      </section>

      {/* ============ STATUS STRIP ============ */}
      <section aria-label="Current status" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          label="Datasets"
          value={datasets.length}
          detail={activeDataset ? `Active: ${formatDate(activeDataset.uploaded_at)}` : 'None uploaded yet'}
        />
        <StatCard
          label="Dashboards"
          value={dashboards.length}
          tone="measure"
          detail={dashboards.length > 0 ? 'Locally saved drafts' : 'Nothing composed yet'}
        />
        <StatCard
          label="Active dataset"
          value={activeDataset ? formatBytes(activeDataset.file_size) : '—'}
          detail={activeDataset ? activeDataset.original_filename : 'Select one from the header'}
        />
        <StatCard
          label="Backend"
          value={backendOnline ? 'Live' : 'Offline'}
          tone={backendOnline ? 'positive' : 'accent'}
          detail={backendOnline ? 'FastAPI on port 8000' : isDemo ? 'Demo mode active' : 'Connect to analyze real data'}
        />
      </section>

      {/* ============ QUICK ACTIONS + RECENT ============ */}
      <div className="mt-6 grid gap-5 lg:grid-cols-5">
        {/* Quick actions */}
        <Card instrument className="lg:col-span-2">
          <CardHeader title="Quick actions" subtitle="Common entry points" />
          <CardBody className="space-y-2">
            {[
              { to: '/datasets', title: 'Upload & profile a dataset', detail: 'CSV, XLSX, JSON, TSV, Parquet — up to 50 MB' },
              { to: '/analyst', title: 'Ask a question', detail: 'Natural-language analysis of the active dataset' },
              { to: '/dashboards', title: 'Compose a dashboard', detail: 'Charts, KPIs, notes and images on one grid' },
              { to: '/reports', title: 'Export results', detail: 'Tables, charts, reports and PDF dashboards' },
            ].map((action) => (
              <Link
                key={action.to + action.title}
                to={action.to}
                className="group flex items-center gap-3 rounded-md border border-transparent px-3 py-2.5 transition-colors hover:border-border hover:bg-surface-2"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-accent-soft text-accent">
                  <svg viewBox="0 0 14 14" className="size-3.5 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="M3 7h8m0 0L8 4m3 3-3 3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <span>
                  <span className="block text-sm font-medium text-text">{action.title}</span>
                  <span className="block text-xs text-text-3">{action.detail}</span>
                </span>
              </Link>
            ))}
          </CardBody>
        </Card>

        {/* Recent datasets */}
        <Card instrument className="lg:col-span-3">
          <CardHeader
            title="Recent datasets"
            subtitle="Registered in this browser"
            actions={
              <Link to="/datasets" className="text-[13px] font-medium text-accent hover:underline">
                View all
              </Link>
            }
          />
          <CardBody>
            {datasets.length === 0 ? (
              <div className="flex flex-col items-center rounded-md border border-dashed border-border py-6">
                <ConvergenceField width={220} height={110} particles={18} />
                <p className="text-sm text-text-3">No datasets yet — your pipeline starts with an upload.</p>
                <Button size="sm" variant="secondary" className="mt-3" onClick={() => navigate('/datasets')}>
                  Go to Dataset Intelligence
                </Button>
              </div>
            ) : (
              <ul role="list" className="divide-y divide-border/70">
                {datasets.slice(0, 4).map((dataset) => (
                  <li key={dataset.dataset_id}>
                    <Link
                      to={`/datasets/${dataset.dataset_id}`}
                      className="flex items-center gap-3 py-2.5 hover:bg-surface-2/60"
                    >
                      <Badge tone="copper">{dataset.file_format.toUpperCase()}</Badge>
                      <span className="min-w-0 flex-1 truncate text-sm text-text">
                        {dataset.original_filename}
                      </span>
                      <span className="mono-readout shrink-0 text-[11px] text-text-3">
                        {formatBytes(dataset.file_size)} · {formatDate(dataset.uploaded_at)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      {/* ============ RECENT DASHBOARDS ============ */}
      <Card instrument className="mt-5">
        <CardHeader
          title="Recent dashboards"
          subtitle="Local drafts saved in this browser"
          actions={
            <Link to="/dashboards" className="text-[13px] font-medium text-accent hover:underline">
              View all
            </Link>
          }
        />
        <CardBody>
          {dashboards.length === 0 ? (
            <p className="py-3 text-sm text-text-3">
              No dashboards yet. Build one from any analysis result with “Add to dashboard”.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {dashboards.slice(0, 3).map((draft) => (
                <Link
                  key={draft.id}
                  to={`/dashboards/${draft.id}`}
                  className="rounded-md border border-border bg-surface-2/60 px-4 py-3 transition-colors hover:border-border-strong"
                >
                  <p className="truncate text-sm font-medium text-text">{draft.title}</p>
                  <p className="mono-readout mt-1 text-[11px] text-text-3">
                    {draft.cards.length} card{draft.cards.length === 1 ? '' : 's'} · edited {formatDate(draft.updatedAt)}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
