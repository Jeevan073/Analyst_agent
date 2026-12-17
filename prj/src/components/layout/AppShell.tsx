/**
 * AppShell — sidebar + header + routed content.
 * Owns connection polling so the whole app reacts to backend changes.
 */

import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { checkHealth, connectionStatus, effectiveMode, onConnectionChange } from '@/services/api/mode';
import type { ConnectionStatus, EffectiveMode } from '@/services/api/mode';

const POLL_INTERVAL = 30_000;

export function AppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [status, setStatus] = useState<ConnectionStatus>(connectionStatus());
  const [mode, setMode] = useState<EffectiveMode>(effectiveMode());

  useEffect(() => {
    checkHealth();
    const timer = setInterval(checkHealth, POLL_INTERVAL);
    const unsubscribe = onConnectionChange((nextStatus, nextMode) => {
      setStatus(nextStatus);
      setMode(nextMode);
    });
    return () => {
      clearInterval(timer);
      unsubscribe();
    };
  }, []);

  return (
    <div className="flex min-h-dvh bg-bg">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-border lg:block">
        <Sidebar />
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-[rgba(26,20,16,0.45)]" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
          <div className="absolute inset-y-0 left-0 w-64 border-r border-border shadow-3">
            <Sidebar onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:ml-60">
        <Header status={status} mode={mode} onMenu={() => setDrawerOpen(true)} />
        <main className="flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
