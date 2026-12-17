/**
 * Theme store — Parchment (light) / Graphite (dark) / system.
 * The initial class is applied by the inline script in index.html
 * before first paint; this store keeps it in sync afterwards.
 */

import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeState {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

function systemPrefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function applyThemeClass(mode: ThemeMode) {
  const dark = mode === 'dark' || (mode === 'system' && systemPrefersDark());
  document.documentElement.classList.toggle('dark', dark);
}

function storedMode(): ThemeMode {
  try {
    const raw = localStorage.getItem('meridian.theme');
    if (raw) {
      const parsed = JSON.parse(raw) as { state: { mode: ThemeMode } };
      if (['light', 'dark', 'system'].includes(parsed.state.mode)) return parsed.state.mode;
    }
  } catch {
    /* ignore */
  }
  return 'system';
}

const media = window.matchMedia('(prefers-color-scheme: dark)');
media.addEventListener('change', () => {
  if (useThemeStore.getState().mode === 'system') {
    applyThemeClass('system');
  }
});

export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: storedMode(),
  setMode: (mode) => {
    try {
      localStorage.setItem('meridian.theme', JSON.stringify({ state: { mode } }));
    } catch {
      /* ignore */
    }
    applyThemeClass(mode);
    set({ mode: get().mode === mode ? mode : mode });
  },
}));

applyThemeClass(useThemeStore.getState().mode);
