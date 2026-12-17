/**
 * Client-side dataset registry.
 *
 * The backend has no dataset-listing endpoint, so the frontend keeps a
 * registry of datasets uploaded during browser sessions in localStorage.
 * This registry is presentation state only — the backend remains the sole
 * owner of dataset files and metadata.
 */

import { create } from 'zustand';
import type { DatasetMetadata } from '@/types/api';

const REGISTRY_KEY = 'meridian.datasets.v1';
const ACTIVE_KEY = 'meridian.activeDataset.v1';

interface DatasetState {
  datasets: DatasetMetadata[];
  activeDatasetId: string | null;
  register: (dataset: DatasetMetadata) => void;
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
