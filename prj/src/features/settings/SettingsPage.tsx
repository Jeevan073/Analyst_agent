/**
 * Settings — theme, mode preference, connection status, build info.
 * No credentials or secrets are shown anywhere on this page.
 */

import { useEffect, useState } from 'react';
import { Badge, DemoBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { useThemeStore } from '@/stores/theme';
import { useDatasetStore } from '@/stores/datasets';
import {
  checkHealth,
  connectionStatus,
  effectiveMode,
  onConnectionChange,
  setModePreference,
} from '@/services/api/mode';
import type { ModePreference } from '@/services/api/mode';
import { useToast } from '@/components/common/Toast';

const THEME_OPTIONS = [
  { id: 'light', label: 'Parchment (light)', detail: 'Warm ivory field, terracotta actions' },
  { id: 'dark', label: 'Graphite (dark)', detail: 'Warm graphite, never blue-black' },
  { id: 'system', label: 'System', detail: 'Follow your operating system' },
] as const;

export default function SettingsPage() {
  const themeMode = useThemeStore((state) => state.mode);
  const setThemeMode = useThemeStore((state) => state.setMode);
  const { datasets, activeDatasetId, setActive } = useDatasetStore();
  const { toast } = useToast();

  const [status, setStatus] = useState(connectionStatus());
  const [mode, setMode] = useState(effectiveMode());
  const [preference, setPreferenceState] = useState<ModePreference>(
    (localStorage.getItem('meridian.modePreference') as ModePreference) ?? 'auto',
  );

  useEffect(() => {
    const unsubscribe = onConnectionChange((nextStatus, nextMode) => {
      setStatus(nextStatus);
      setMode(nextMode);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  function handlePreference(next: ModePreference) {
    setPreferenceState(next);
    setModePreference(next);
    setMode(effectiveMode());
    toast(
      next === 'demo'
        ? 'Demo Mode forced — all data is labeled fixtures.'
        : 'Auto mode — live when the backend is reachable.',
      'info',
    );
  }

  function handleClearRegistry() {
    datasets.forEach((dataset) => useDatasetStore.getState().forget(dataset.dataset_id));
    toast('Dataset registry cleared (server files untouched)');
  }

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 sm:px-6">
      <div className="pb-5 pt-6">
        <h2 className="font-display text-2xl text-text">Settings</h2>
        <p className="mt-1 text-sm text-text-3">
          Preferences, connection and configuration. This page never displays
          credentials or secrets.
        </p>
      </div>

      <div className="space-y-5">
        {/* Theme */}
        <Card instrument>
          <CardHeader title="Appearance" subtitle="Applies instantly across the workspace" />
          <CardBody>
            <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Theme">
              {THEME_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  role="radio"
                  aria-checked={themeMode === option.id}
                  onClick={() => setThemeMode(option.id)}
                  className={`rounded-lg border px-4 py-3 text-left transition-colors ${
                    themeMode === option.id
                      ? 'border-accent bg-accent-soft/50 ring-2 ring-accent/20'
                      : 'border-border hover:border-border-strong'
                  }`}
                >
                  <p className="text-sm font-medium text-text">{option.label}</p>
                  <p className="mt-0.5 text-[12px] text-text-3">{option.detail}</p>
                </button>
              ))}
            </div>
          </CardBody>
        </Card>

        {/* Visualization preferences */}
        <Card instrument>
          <CardHeader title="Visualization" subtitle="How charts behave" />
          <CardBody className="space-y-2.5 text-sm text-text-2">
            <div className="flex items-center justify-between gap-4 rounded-md border border-border bg-surface-2/50 px-4 py-2.5">
              <div>
                <p className="font-medium text-text">Compatible chart types only</p>
                <p className="text-[12px] text-text-3">
                  Type switching is gated by data shape — incompatible charts are never offered.
                </p>
              </div>
              <Badge tone="positive">Always on</Badge>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-md border border-border bg-surface-2/50 px-4 py-2.5">
              <div>
                <p className="font-medium text-text">Reduced motion</p>
                <p className="text-[12px] text-text-3">
                  Follows your OS preference; all orbital/wave animations disable automatically.
                </p>
              </div>
              <Badge tone="ai">System</Badge>
            </div>
          </CardBody>
        </Card>

        {/* Connection & mode */}
        <Card instrument>
          <CardHeader
            title="Backend connection"
            subtitle="FastAPI API base: /api (dev proxy → localhost:8000)"
            actions={
              <Badge tone={status === 'online' ? 'positive' : status === 'offline' ? 'caution' : 'neutral'}>
                {status === 'checking' ? 'Checking…' : status === 'online' ? 'Online' : 'Offline'}
              </Badge>
            }
          />
          <CardBody className="space-y-4">
            <div className="rounded-md border border-border bg-surface-2/50 px-4 py-3">
              <p className="flex flex-wrap items-center gap-2 text-[13px]">
                <span className="font-medium text-text">Effective mode:</span>
                {mode === 'demo' ? <DemoBadge /> : <Badge tone="positive">Live backend</Badge>}
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-text-3">
                {mode === 'demo'
                  ? 'All analysis surfaces show clearly labeled fixtures. Nothing is presented as live analytics.'
                  : 'Analysis results come from the verified FastAPI endpoints.'}
              </p>
            </div>

            <fieldset>
              <legend className="mb-1.5 text-[13px] font-medium text-text-2">Mode preference</legend>
              <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Mode preference">
                {([
                  { id: 'auto', label: 'Auto', detail: 'Live when healthy, demo when offline' },
                  { id: 'demo', label: 'Force demo', detail: 'Always use labeled fixtures' },
                ] as const).map((option) => (
                  <button
                    key={option.id}
                    role="radio"
                    aria-checked={preference === option.id}
                    onClick={() => handlePreference(option.id)}
                    className={`rounded-lg border px-4 py-2.5 text-left ${
                      preference === option.id
                        ? 'border-accent bg-accent-soft/50 ring-2 ring-accent/20'
                        : 'border-border hover:border-border-strong'
                    }`}
                  >
                    <p className="text-sm font-medium text-text">{option.label}</p>
                    <p className="text-[12px] text-text-3">{option.detail}</p>
                  </button>
                ))}
              </div>
            </fieldset>

            <Button variant="secondary" size="sm" onClick={() => checkHealth().then(() => toast('Health check complete'))}>
              Run health check now
            </Button>
          </CardBody>
        </Card>

        {/* Frontend configuration info */}
        <Card instrument>
          <CardHeader title="Configuration" subtitle="Non-secret build and registry info" />
          <CardBody>
            <dl className="space-y-2 text-[13px]">
              {[
                { label: 'API base', value: '/api (same-origin; proxied in dev)' },
                { label: 'Health path', value: '/health' },
                { label: 'Registered datasets', value: `${datasets.length} in this browser` },
                { label: 'Active dataset', value: activeDatasetId ?? 'none' },
                { label: 'Charts engine', value: 'Apache ECharts (lazy-loaded)' },
                { label: 'Dashboard storage', value: 'localStorage — local drafts' },
                { label: 'Image storage', value: 'session object URLs (no backend)' },
              ].map((row) => (
                <div key={row.label} className="flex items-baseline justify-between gap-4 border-b border-border/50 pb-2 last:border-0">
                  <dt className="text-text-3">{row.label}</dt>
                  <dd className="mono-readout max-w-[60%] truncate text-right text-text-2" title={row.value}>
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
            {datasets.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
                <p className="text-[13px] text-text-2">Forget the local dataset registry?</p>
                <Button size="sm" variant="danger" onClick={handleClearRegistry}>
                  Clear registry
                </Button>
                {activeDatasetId && (
                  <Button size="sm" variant="ghost" onClick={() => setActive(null)}>
                    Clear active selection
                  </Button>
                )}
              </div>
            )}
            <p className="mt-3 text-xs leading-relaxed text-text-3">
              The registry is browser-only bookkeeping (the backend has no dataset-listing
              endpoint). Clearing it does not delete anything server-side.
            </p>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
