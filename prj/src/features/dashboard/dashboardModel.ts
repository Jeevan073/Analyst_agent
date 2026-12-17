/**
 * Dashboard draft persistence (browser-local).
 * The backend has no dashboard storage, so dashboards are saved in
 * localStorage and always described as "local drafts" in the UI.
 */

export type DashboardCardType = 'chart' | 'kpi' | 'text' | 'image';

export type CardSize = 'sm' | 'md' | 'wide' | 'lg';

export interface DashboardChartPayload {
  /** NormalizedResult serialized for storage. */
  result: {
    kind: 'scalar' | 'series';
    title: string;
    value?: number | null;
    labels: string[];
    series: { name: string; values: (number | null)[] }[];
    isTimeSeries: boolean;
    meta: {
      operation?: string;
      column?: string | null;
      groupBy?: string | null;
      filteredRows?: number;
      resultCount?: number;
      source: 'live' | 'demo';
      datasetId?: string;
      datasetName?: string;
    };
    warnings: string[];
  };
  chartType: string;
  /** Stable key into the in-memory chart payload registry (session-only). */
  payloadKey?: string;
}

export interface DashboardKpiPayload {
  label: string;
  value: string;
  unit?: string;
  tone: 'neutral' | 'measure' | 'accent' | 'positive' | 'ai';
}

export interface DashboardTextPayload {
  heading: string;
  body: string;
}

export interface DashboardImagePayload {
  /** Object URL — session-only preview until real image storage exists. */
  src: string;
  caption: string;
  naturalWidth?: number;
}

export interface DashboardCard {
  id: string;
  type: DashboardCardType;
  size: CardSize;
  title: string;
  chart?: DashboardChartPayload;
  kpi?: DashboardKpiPayload;
  text?: DashboardTextPayload;
  image?: DashboardImagePayload;
}

export interface DashboardDraft {
  id: string;
  title: string;
  description: string;
  cards: DashboardCard[];
  createdAt: string;
  updatedAt: string;
}

const KEY = 'meridian.dashboards.v1';

/** In-session registry of full chart payloads (not persisted). */
const chartPayloads = new Map<string, DashboardChartPayload>();

export function registerChartPayload(payload: DashboardChartPayload): string {
  const key = `chart_${Math.random().toString(36).slice(2, 10)}`;
  chartPayloads.set(key, payload);
  return key;
}

export function getChartPayload(key: string | undefined): DashboardChartPayload | undefined {
  return key ? chartPayloads.get(key) : undefined;
}

export function forgetChartPayload(key: string | undefined) {
  if (key) chartPayloads.delete(key);
}

function load(): DashboardDraft[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DashboardDraft[]) : [];
  } catch {
    return [];
  }
}

function persist(dashboards: DashboardDraft[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(dashboards));
  } catch {
    /* storage unavailable */
  }
}

export function listDashboards(): DashboardDraft[] {
  return load().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getDashboard(id: string): DashboardDraft | null {
  return load().find((d) => d.id === id) ?? null;
}

export function createDashboard(title = 'Untitled dashboard', description = ''): DashboardDraft {
  const now = new Date().toISOString();
  const draft: DashboardDraft = {
    id: `dash_${Math.random().toString(36).slice(2, 10)}`,
    title,
    description,
    cards: [],
    createdAt: now,
    updatedAt: now,
  };
  const all = load();
  all.push(draft);
  persist(all);
  return draft;
}

export function saveDashboard(draft: DashboardDraft): DashboardDraft {
  const updated: DashboardDraft = { ...draft, updatedAt: new Date().toISOString() };
  const all = load();
  const index = all.findIndex((d) => d.id === updated.id);
  if (index >= 0) all[index] = updated;
  else all.push(updated);
  persist(all);
  return updated;
}

export function deleteDashboard(id: string): void {
  persist(load().filter((d) => d.id !== id));
}

export function newCardId(): string {
  return `card_${Math.random().toString(36).slice(2, 10)}`;
}
