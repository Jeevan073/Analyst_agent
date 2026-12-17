/**
 * App header — page context, active dataset selector, theme switch.
 */

import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Badge, DemoBadge } from '@/components/common/Badge';
import { useThemeStore } from '@/stores/theme';
import { useDatasetStore } from '@/stores/datasets';
import { truncate } from '@/utils/format';
import type { ConnectionStatus, EffectiveMode } from '@/services/api/mode';

const TITLES: Record<string, { title: string; subtitle: string }> = {
  '/': { title: 'Overview', subtitle: 'The state of your intelligence pipeline' },
  '/datasets': { title: 'Dataset Intelligence', subtitle: 'Upload, inspect, understand and clean' },
  '/analyst': { title: 'AI Analyst', subtitle: 'Ask questions in plain language' },
  '/dashboards': { title: 'Dashboards', subtitle: 'Compose your analytical workspace' },
  '/reports': { title: 'Reports & Exports', subtitle: 'Take results out of the system' },
  '/settings': { title: 'Settings', subtitle: 'Preferences and connection' },
};

function ThemeToggle() {
  const mode = useThemeStore((s) => s.mode);
  const setMode = useThemeStore((s) => s.setMode);
  const next = mode === 'light' ? 'dark' : mode === 'dark' ? 'system' : 'light';
  const label = `Theme: ${mode}. Switch to ${next}.`;

  return (
    <button
      onClick={() => setMode(next)}
      aria-label={label}
      title={label}
      className="flex size-9 items-center justify-center rounded-md border border-border bg-surface text-text-2 transition-colors hover:border-border-strong hover:text-text"
    >
      {mode === 'light' && (
        <svg viewBox="0 0 20 20" className="size-[17px]" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <circle cx="10" cy="10" r="4" />
          <path d="M10 2v2m0 12v2M2 10h2m12 0h2M4.3 4.3l1.4 1.4m8.6 8.6 1.4 1.4m0-11.4-1.4 1.4M5.7 14.3l-1.4 1.4" strokeLinecap="round" />
        </svg>
      )}
      {mode === 'dark' && (
        <svg viewBox="0 0 20 20" className="size-[17px]" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M16.5 12.2A7 7 0 0 1 7.8 3.5a7 7 0 1 0 8.7 8.7Z" strokeLinejoin="round" />
        </svg>
      )}
      {mode === 'system' && (
        <svg viewBox="0 0 20 20" className="size-[17px]" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <rect x="3" y="4" width="14" height="9" rx="1.5" />
          <path d="M7 16h6m-3-3v3" strokeLinecap="round" />
        </svg>
      )}
    </button>
  );
}

export function Header({
  status,
  mode,
  onMenu,
}: {
  status: ConnectionStatus;
  mode: EffectiveMode;
  onMenu: () => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { datasets, activeDatasetId, setActive } = useDatasetStore();
  const [selectorOpen, setSelectorOpen] = useState(false);

  const meta =
    TITLES[location.pathname] ??
    (location.pathname.startsWith('/datasets/')
      ? { title: 'Dataset Intelligence', subtitle: 'Inspect a single dataset' }
      : location.pathname.startsWith('/dashboards/')
        ? { title: 'Dashboards', subtitle: 'Compose your analytical workspace' }
        : { title: 'Meridian', subtitle: 'AI Data Analyst' });

  const activeDataset = datasets.find((d) => d.dataset_id === activeDatasetId) ?? null;

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-bg/85 backdrop-blur-sm">
      <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
        <button
          onClick={onMenu}
          aria-label="Open navigation menu"
          className="flex size-9 shrink-0 items-center justify-center rounded-md text-text-2 hover:bg-surface-2 lg:hidden"
        >
          <svg viewBox="0 0 20 20" className="size-5" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M3 5h14M3 10h14M3 15h14" strokeLinecap="round" />
          </svg>
        </button>

        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-[17px] leading-tight text-text">{meta.title}</h1>
          <p className="hidden truncate text-[12px] text-text-3 sm:block">{meta.subtitle}</p>
        </div>

        {/* Active dataset selector */}
        <div className="relative">
          <button
            onClick={() => setSelectorOpen((open) => !open)}
            aria-expanded={selectorOpen}
            aria-haspopup="listbox"
            aria-label={activeDataset ? `Active dataset: ${activeDataset.original_filename}. Change dataset.` : 'Select active dataset'}
            className="flex h-9 max-w-[190px] items-center gap-2 rounded-md border border-border bg-surface px-3 text-[13px] text-text-2 hover:border-border-strong sm:max-w-[260px]"
          >
            <svg viewBox="0 0 16 16" className="size-3.5 shrink-0 text-copper" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <ellipse cx="8" cy="4" rx="5.5" ry="2.2" />
              <path d="M2.5 4v8c0 1.2 2.5 2.2 5.5 2.2s5.5-1 5.5-2.2V4M2.5 8c0 1.2 2.5 2.2 5.5 2.2s5.5-1 5.5-2.2" />
            </svg>
            <span className="truncate">{activeDataset ? truncate(activeDataset.original_filename, 26) : 'No dataset selected'}</span>
            <svg viewBox="0 0 12 12" className={`size-2.5 shrink-0 transition-transform ${selectorOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="m2 4 4 4 4-4" strokeLinecap="round" />
            </svg>
          </button>

          {selectorOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setSelectorOpen(false)} aria-hidden="true" />
              <div
                role="listbox"
                aria-label="Active dataset"
                className="absolute right-0 z-20 mt-1.5 w-72 rounded-md border border-border bg-surface py-1 shadow-2"
              >
                {datasets.length === 0 ? (
                  <p className="px-3 py-2.5 text-[13px] text-text-3">
                    No datasets yet.{' '}
                    <Link to="/datasets" className="text-accent hover:underline" onClick={() => setSelectorOpen(false)}>
                      Upload one first.
                    </Link>
                  </p>
                ) : (
                  datasets.map((dataset) => (
                    <button
                      key={dataset.dataset_id}
                      role="option"
                      aria-selected={dataset.dataset_id === activeDatasetId}
                      onClick={() => {
                        setActive(dataset.dataset_id);
                        setSelectorOpen(false);
                      }}
                      className={`flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] hover:bg-surface-2 ${
                        dataset.dataset_id === activeDatasetId ? 'text-accent' : 'text-text-2'
                      }`}
                    >
                      <span className="truncate">{dataset.original_filename}</span>
                      <span className="mono-readout ml-auto shrink-0 text-[10px] uppercase text-text-3">
                        {dataset.file_format}
                      </span>
                    </button>
                  ))
                )}
                <div className="mt-1 border-t border-border pt-1">
                  <button
                    onClick={() => {
                      setSelectorOpen(false);
                      navigate('/datasets');
                    }}
                    className="w-full px-3 py-2 text-left text-[13px] font-medium text-accent hover:bg-surface-2"
                  >
                    Manage datasets →
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {mode === 'demo' && <DemoBadge className="hidden md:inline-flex" />}
        {status === 'offline' && mode === 'live' && <Badge tone="caution">Offline</Badge>}

        <ThemeToggle />
      </div>
    </header>
  );
}
