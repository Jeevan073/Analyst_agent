/**
 * Connection monitoring and Demo Mode.
 *
 * Demo Mode exists so the product remains presentable when the backend is
 * offline. Demo fixtures live in ./demo/fixtures.ts and are ALWAYS labeled
 * on screen — demo results are never presented as live analytics and are
 * never mixed with live results (mode switches atomically for the whole app).
 */

import type { HealthResponse } from '@/types/api';

export type ConnectionStatus = 'checking' | 'online' | 'offline';
export type ModePreference = 'auto' | 'demo';
export type EffectiveMode = 'live' | 'demo';

interface HealthState {
  status: ConnectionStatus;
  preference: ModePreference;
  listeners: Set<(status: ConnectionStatus, mode: EffectiveMode) => void>;
  lastChecked: number | null;
}

const state: HealthState = {
  status: 'checking',
  preference: 'auto',
  listeners: new Set(),
  lastChecked: null,
};

export function effectiveMode(): EffectiveMode {
  if (state.preference === 'demo') return 'demo';
  return state.status === 'online' ? 'live' : 'demo';
}

export function connectionStatus(): ConnectionStatus {
  return state.status;
}

export function modePreference(): ModePreference {
  return state.preference;
}

export function onConnectionChange(
  listener: (status: ConnectionStatus, mode: EffectiveMode) => void,
): () => void {
  state.listeners.add(listener);
  return () => state.listeners.delete(listener);
}

function notify() {
  const mode = effectiveMode();
  state.listeners.forEach((listener) => listener(state.status, mode));
}

export function setModePreference(preference: ModePreference) {
  state.preference = preference;
  try {
    localStorage.setItem('meridian.modePreference', preference);
  } catch {
    /* storage unavailable */
  }
  notify();
}

function restorePreference() {
  try {
    const stored = localStorage.getItem('meridian.modePreference');
    if (stored === 'demo' || stored === 'auto') state.preference = stored;
  } catch {
    /* storage unavailable */
  }
}

/** Check backend health. Public paths are proxied by the dev server. */
export async function checkHealth(): Promise<ConnectionStatus> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const response = await fetch('/health', { signal: controller.signal });
    clearTimeout(timeout);
    if (!response.ok) throw new Error(String(response.status));
    const body = (await response.json()) as HealthResponse;
    state.status = body.status === 'healthy' ? 'online' : 'offline';
  } catch {
    state.status = 'offline';
  }
  state.lastChecked = Date.now();
  notify();
  return state.status;
}

restorePreference();
