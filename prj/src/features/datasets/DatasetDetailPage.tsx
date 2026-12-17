/**
 * Dataset workspace — overview, profile, domain, cleaning and preview
 * for one dataset, organized as instrument tabs.
 */

import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchProfile } from '@/services/api/datasets';
import { effectiveMode } from '@/services/api/mode';
import { useDatasetStore } from '@/stores/datasets';
import { Badge, DemoBadge } from '@/components/common/Badge';
import { ErrorState, Skeleton } from '@/components/common/states';
import { StatCard } from '@/components/common/StatCard';
import { formatBytes, formatDate } from '@/utils/format';
import { ProfilePanel, PreviewPanel } from './ProfilePanel';
import { DomainPanel } from './DomainPanel';
import { CleaningPanel } from './CleaningPanel';
import { EdaPanel } from './EdaPanel';

type Tab = 'overview' | 'profile' | 'domain' | 'cleaning' | 'eda' | 'preview';

const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'profile', label: 'Profile' },
  { id: 'domain', label: 'Domain' },
  { id: 'cleaning', label: 'Cleaning' },
  { id: 'eda', label: 'EDA' },
  { id: 'preview', label: 'Preview' },
];

export default function DatasetDetailPage() {
  const { datasetId = '' } = useParams();
  const { datasets, setActive, activeDatasetId } = useDatasetStore();
  const [tab, setTab] = useState<Tab>('overview');
  const isDemo = effectiveMode() === 'demo';

  const meta = datasets.find((d) => d.dataset_id === datasetId);

  const profileQuery = useQuery({
    queryKey: ['profile', datasetId, isDemo],
    queryFn: async () => {
      if (isDemo) {
        // Demo mode: fixture profile (labeled downstream).
        const { DEMO_PROFILE } = await import('@/services/api/demo/fixtures');
        return { ...DEMO_PROFILE, demo: true } as const;
      }
      const result = await fetchProfile(datasetId);
      return { ...result, demo: false } as const;
    },
    enabled: datasetId.length > 0,
  });

  const knownColumns = useMemo(
    () => profileQuery.data?.profile.columns.map((column) => column.column_name) ?? [],
    [profileQuery.data],
  );

  if (!meta && !isDemo) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <ErrorState
          title="Dataset not registered"
          message="This browser has no record of that dataset. The backend exposes no listing endpoint, so only datasets uploaded from this browser can be opened by id."
        />
        <div className="text-center">
          <Link to="/datasets" className="text-sm font-medium text-accent hover:underline">
            ← Back to Dataset Intelligence
          </Link>
        </div>
      </div>
    );
  }

  const profile = profileQuery.data;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
      {/* Breadcrumb + header */}
      <div className="pb-4 pt-6">
        <nav aria-label="Breadcrumb" className="text-[13px] text-text-3">
          <Link to="/datasets" className="hover:text-accent hover:underline">Datasets</Link>
          <span aria-hidden="true"> / </span>
          <span className="text-text-2">{meta?.original_filename ?? datasetId}</span>
        </nav>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h2 className="font-display text-2xl text-text">
            {meta?.original_filename ?? 'Demo dataset'}
          </h2>
          {meta && <Badge tone="copper">{meta.file_format.toUpperCase()}</Badge>}
          {isDemo && <DemoBadge />}
          {meta && datasetId !== activeDatasetId && (
            <button
              onClick={() => setActive(datasetId)}
              className="rounded-md border border-border px-2.5 py-1 text-[13px] text-text-2 hover:border-border-strong"
            >
              Set as active dataset
            </button>
          )}
          {meta && datasetId === activeDatasetId && <Badge tone="positive">Active</Badge>}
        </div>
        {meta && (
          <p className="mono-readout mt-1.5 text-[11px] text-text-3">
            {formatBytes(meta.file_size)} · uploaded {formatDate(meta.uploaded_at)} · id {datasetId}
          </p>
        )}
      </div>

      {/* Tabs */}
      <div role="tablist" aria-label="Dataset workspace sections" className="flex gap-1 border-b border-border">
        {TABS.map((entry) => (
          <button
            key={entry.id}
            role="tab"
            id={`tab-${entry.id}`}
            aria-selected={tab === entry.id}
            aria-controls={`panel-${entry.id}`}
            onClick={() => setTab(entry.id)}
            className={`-mb-px border-b-2 px-3.5 py-2.5 text-sm transition-colors ${
              tab === entry.id
                ? 'border-accent font-medium text-accent'
                : 'border-transparent text-text-2 hover:text-text'
            }`}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {/* Panels */}
      <div
        role="tabpanel"
        id={`panel-${tab}`}
        aria-labelledby={`tab-${tab}`}
        className="pt-5"
      >
        {profileQuery.isLoading && (
          <div className="grid gap-4 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="rounded-lg border border-border bg-surface p-5">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="mt-3 h-7 w-20" />
              </div>
            ))}
          </div>
        )}

        {profileQuery.isError && (
          <ErrorState
            title="Could not load profile"
            message={profileQuery.error instanceof Error ? profileQuery.error.message : 'The backend request failed.'}
            onRetry={() => profileQuery.refetch()}
          />
        )}

        {profile && tab === 'overview' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatCard label="Rows" value={profile.profile.total_rows.toLocaleString('en-US')} />
              <StatCard label="Columns" value={profile.profile.total_columns} />
              <StatCard
                label="Missing cells"
                value={profile.profile.columns.reduce((sum, column) => sum + column.missing_values, 0).toLocaleString('en-US')}
                tone="measure"
              />
              <StatCard
                label="Duplicate rows"
                value={profile.profile.duplicate_rows.toLocaleString('en-US')}
                tone={profile.profile.duplicate_rows > 0 ? 'accent' : 'neutral'}
              />
            </div>
            <ProfilePanel profile={profile.profile} summaryOnly />
          </div>
        )}

        {profile && tab === 'profile' && <ProfilePanel profile={profile.profile} />}

        {tab === 'domain' && <DomainPanel datasetId={datasetId} columns={knownColumns} />}

        {tab === 'cleaning' && <CleaningPanel datasetId={datasetId} />}

        {tab === 'eda' && <EdaPanel datasetId={datasetId} />}

        {profile && tab === 'preview' && <PreviewPanel profile={profile.profile} />}
      </div>
    </div>
  );
}
