/**
 * Client-side dataset registry cache.
 *
 * Neon is the source of truth. localStorage is retained as an offline/startup
 * cache and is refreshed from GET /api/datasets when the Dataset page opens.
 */

import { create } from 'zustand';
import type { DatasetMetadata } from '@/types/api';

const REGISTRY_KEY = 'meridian.datasets.v1';
const ACTIVE_KEY = 'meridian.activeDataset.v1';

interface DatasetState {
  datasets: DatasetMetadata[];
  activeDatasetId: string | null;
  register: (dataset: DatasetMetadata) => void;
  replaceAll: (datasets: DatasetMetadata[]) => void;
  setActive: (datasetId: string | null) => void;
  forget: (datasetId: string) => void;
}

function loadRegistry(): DatasetMetadata[] {
  try {
    const raw = localStorage.getItem(REGISTRY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DatasetMetadata[]) : [];
  } catch {
    return [];
  }
}

function persist(datasets: DatasetMetadata[]) {
  try {
    localStorage.setItem(REGISTRY_KEY, JSON.stringify(datasets));
  } catch {
    /* storage unavailable */
  }
}

function loadActive(): string | null {
  try {
    return localStorage.getItem(ACTIVE_KEY);
  } catch {
    return null;
  }
}

export const useDatasetStore = create<DatasetState>((set, get) => ({
  datasets: loadRegistry(),
  activeDatasetId: loadActive(),
  register: (dataset) => {
    const existing = get().datasets.filter((d) => d.dataset_id !== dataset.dataset_id);
    const datasets = [dataset, ...existing];
    persist(datasets);
    try {
      localStorage.setItem(ACTIVE_KEY, dataset.dataset_id);
    } catch {
      /* ignore */
    }
    set({ datasets, activeDatasetId: dataset.dataset_id });
  },
  replaceAll: (datasets) => {
    persist(datasets);
    const currentActive = get().activeDatasetId;
    const activeDatasetId = datasets.some((d) => d.dataset_id === currentActive)
      ? currentActive
      : (datasets[0]?.dataset_id ?? null);
    try {
      if (activeDatasetId) localStorage.setItem(ACTIVE_KEY, activeDatasetId);
      else localStorage.removeItem(ACTIVE_KEY);
    } catch {
      /* ignore */
    }
    set({ datasets, activeDatasetId });
  },
  setActive: (datasetId) => {
    try {
      if (datasetId) localStorage.setItem(ACTIVE_KEY, datasetId);
      else localStorage.removeItem(ACTIVE_KEY);
    } catch {
      /* ignore */
    }
    set({ activeDatasetId: datasetId });
  },
  forget: (datasetId) => {
    const datasets = get().datasets.filter((d) => d.dataset_id !== datasetId);
    persist(datasets);
    if (get().activeDatasetId === datasetId) {
      get().setActive(null);
    }
    set({ datasets });
  },
}));

export function getActiveDataset(): DatasetMetadata | null {
  const { datasets, activeDatasetId } = useDatasetStore.getState();
  if (!activeDatasetId) return null;
  return datasets.find((d) => d.dataset_id === activeDatasetId) ?? null;
}
