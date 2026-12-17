/**
 * App sidebar — navigation with the orbital product mark and a live
 * backend connection indicator at the base.
 */

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { effectiveMode, checkHealth, onConnectionChange } from '@/services/api/mode';
import type { ConnectionStatus, EffectiveMode } from '@/services/api/mode';
import { useDatasetStore } from '@/stores/datasets';

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
}

function NavIcon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 20 20" className="size-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d={path} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const NAV: NavItem[] = [
  { to: '/', label: 'Overview', icon: <NavIcon path="M3 10a7 7 0 1 1 14 0 7 7 0 0 1-14 0Zm7-4v4l3 2" /> },
  { to: '/datasets', label: 'Datasets', icon: <NavIcon path="M10 3c-3.9 0-7 1.1-7 2.5v9C3 15.9 6.1 17 10 17s7-1.1 7-2.5v-9C17 4.1 13.9 3 10 3Zm7 2.5C17 6.9 13.9 8 10 8S3 6.9 3 5.5m14 4C17 10.9 13.9 12 10 12S3 10.9 3 9.5" /> },
  { to: '/analyst', label: 'AI Analyst', icon: <NavIcon path="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7Z" /> },
  { to: '/dashboards', label: 'Dashboards', icon: <NavIcon path="M3 3h5v7H3V3Zm9 0h5v4h-5V3ZM3 13h5v4H3v-4Zm9-3h5v7h-5v-7Z" /> },
  { to: '/reports', label: 'Reports', icon: <NavIcon path="M6 2h6l4 4v12H6V2Zm6 0v4h4M9 11h6M9 14h6" /> },
  { to: '/settings', label: 'Settings', icon: <NavIcon path="M10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm7-2.5c0 .5-.05 1-.14 1.46l1.6 1.24-1.5 2.6-1.9-.76A7 7 0 0 1 12.6 16l-.3 2H8.3L8 16a7 7 0 0 1-2.46-1.46l-1.9.76-1.5-2.6 1.6-1.24A7.4 7.4 0 0 1 3.6 10" /> },
];

function ConnectionDot({ status }: { status: ConnectionStatus }) {
  const color =
    status === 'online' ? 'bg-positive'
    : status === 'offline' ? 'bg-caution'
    : 'bg-text-3 animate-pulse';
  return <span className={`size-1.5 shrink-0 rounded-full ${color}`} aria-hidden="true" />;
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const [status, setStatus] = useState<ConnectionStatus>('checking');
  const [mode, setMode] = useState<EffectiveMode>(effectiveMode());
  const datasetCount = useDatasetStore((s) => s.datasets.length);

  useEffect(() => {
    setStatus(
      document.querySelector('.connection-init') ? 'checking' : 'checking',
    );
    checkHealth().then((next) => {
      setStatus(next);
      setMode(effectiveMode());
    });
    return onConnectionChange((nextStatus, nextMode) => {
      setStatus(nextStatus);
      setMode(nextMode);
    });
  }, []);

  return (
    <div className="flex h-full flex-col bg-surface">
      {/* Product mark */}
      <div className="flex items-center gap-2.5 px-5 pb-5 pt-6">
        <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
          <circle cx="16" cy="16" r="3" fill="var(--text)" />
          <ellipse cx="16" cy="16" rx="10" ry="5.5" fill="none" stroke="var(--accent)" strokeWidth="1.6" transform="rotate(-24 16 16)" />
          <ellipse cx="16" cy="16" rx="10" ry="5.5" fill="none" stroke="var(--ai)" strokeWidth="1.6" transform="rotate(52 16 16)" />
          <circle cx="24.5" cy="11" r="1.7" fill="var(--measure)" />
        </svg>
        <div className="leading-tight">
          <p className="font-display text-[17px] font-semibold text-text">Meridian</p>
          <p className="mono-readout text-[10px] uppercase tracking-[0.14em] text-text-3">
            AI Data Analyst
          </p>
        </div>
      </div>

      <nav aria-label="Primary" className="flex-1 space-y-0.5 px-3">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
                isActive
                  ? 'bg-accent-soft font-medium text-accent'
                  : 'text-text-2 hover:bg-surface-2 hover:text-text'
              }`
            }
          >
            {item.icon}
            <span className="flex-1">{item.label}</span>
            {item.to === '/datasets' && datasetCount > 0 && (
              <span className="mono-readout rounded-sm bg-surface-3 px-1.5 py-0.5 text-[10px] text-text-2">
                {datasetCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Connection status */}
      <div className="mx-3 mb-4 rounded-md border border-border bg-surface-2 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <ConnectionDot status={status} />
          <p className="text-[12px] font-medium text-text-2">
            {status === 'checking' ? 'Checking backend…' : status === 'online' ? 'Backend connected' : 'Backend offline'}
          </p>
        </div>
        {mode === 'demo' && (
          <p className="mono-readout mt-1 text-[10px] uppercase tracking-[0.12em] text-measure">
            Demo mode — sample data
          </p>
        )}
      </div>
    </div>
  );
}
