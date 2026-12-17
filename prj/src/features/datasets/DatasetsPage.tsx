/**
 * Dataset Intelligence — registry + upload.
 * Upload and dataset listing use the real backend APIs; in Demo Mode
 * a clearly labeled fixture dataset is registered instead.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { DEMO_DATASETS } from '@/services/api/demo/fixtures';
import { effectiveMode } from '@/services/api/mode';
import { deleteDataset, fetchDatasets } from '@/services/api/datasets';
import { useDatasetStore } from '@/stores/datasets';
import { Button } from '@/components/common/Button';
import { Badge, DemoBadge } from '@/components/common/Badge';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { useToast } from '@/components/common/Toast';
import { ErrorState } from '@/components/common/states';
import { formatBytes, formatDate } from '@/utils/format';
import type { DatasetMetadata } from '@/types/api';

const ACCEPTED = '.csv,.xlsx,.json,.tsv,.parquet';
const MAX_BYTES = 50 * 1024 * 1024;

type UploadPhase = 'idle' | 'uploading' | 'success' | 'error';

interface UploadState {
  phase: UploadPhase;
  progress: number;
  message: string;
  dataset?: DatasetMetadata;
}

function formatBugPreservingName(name: string) {
  return name;
}

export default function DatasetsPage() {
  const { datasets, register, replaceAll, forget, setActive, activeDatasetId } = useDatasetStore();
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [upload, setUpload] = useState<UploadState>({ phase: 'idle', progress: 0, message: '' });
  const [deletingDatasetId, setDeletingDatasetId] = useState<string | null>(null);

  const isDemo = effectiveMode() === 'demo';

  useEffect(() => {
    if (isDemo) return;
    let cancelled = false;

    fetchDatasets()
      .then((response) => {
        if (!cancelled) replaceAll(response.datasets);
      })
      .catch((error) => {
        if (!cancelled) {
          const message = error instanceof Error ? error.message : 'Could not refresh datasets from the backend.';
          toast(`Showing cached datasets. ${message}`, 'error');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isDemo, replaceAll, toast]);

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      const file = files?.[0];
      if (!file) return;

      const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
      if (!['.csv', '.xlsx', '.json', '.tsv', '.parquet'].includes(extension)) {
        setUpload({
          phase: 'error',
          progress: 0,
          message: `Unsupported format "${extension}". The backend accepts CSV, XLSX, JSON, TSV and Parquet.`,
        });
        return;
      }
      if (file.size > MAX_BYTES) {
        setUpload({
          phase: 'error',
          progress: 0,
          message: `File exceeds the backend's 50 MB upload limit (selected: ${formatBytes(file.size)}).`,
        });
        return;
      }

      setUpload({ phase: 'uploading', progress: 12, message: `Reading ${file.name}…` });

      try {
        // Fake-but-honest progress: XHR upload progress against the proxied API.
        const result = await new Promise<DatasetMetadata>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', '/api/datasets/upload');
          xhr.upload.addEventListener('progress', (event) => {
            if (event.lengthComputable) {
              const pct = Math.round((event.loaded / event.total) * 88) + 10;
              setUpload((current) => ({ ...current, progress: Math.min(pct, 98), message: 'Uploading…' }));
            }
          });
          xhr.addEventListener('load', () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              try {
                const body = JSON.parse(xhr.responseText) as { dataset: DatasetMetadata };
                resolve(body.dataset);
              } catch {
                reject(new Error('Backend returned an unexpected response.'));
              }
            } else {
              let detail = `Upload failed with status ${xhr.status}`;
              try {
                const parsed = JSON.parse(xhr.responseText) as { detail?: string };
                if (parsed.detail) detail = parsed.detail;
              } catch { /* no body */ }
              reject(new Error(detail));
            }
          });
          xhr.addEventListener('error', () =>
            reject(new Error('Could not reach the backend. Is it running on port 8000?')),
          );
          xhr.addEventListener('abort', () => reject(new Error('Upload cancelled.')));
          xhr.send(fileToForm(file));
        });

        register(result);
        setUpload({ phase: 'success', progress: 100, message: 'Upload complete', dataset: result });
        toast(`Dataset uploaded: ${result.original_filename}`, 'success');
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Upload failed.';
        setUpload({ phase: 'error', progress: 0, message });
        toast(message, 'error');
      }
    },
    [register, toast],
  );

  function handleDemoUpload() {
    const fixture = DEMO_DATASETS[0];
    register(fixture);
    setUpload({ phase: 'success', progress: 100, message: 'Demo dataset registered', dataset: fixture });
    toast('Demo dataset registered (sample data, not a real upload)', 'success');
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
      <div className="pb-5 pt-6">
        <h2 className="font-display text-2xl text-text">Dataset Intelligence</h2>
        <p className="mt-1 text-sm text-text-3">
          Upload a file, then inspect its profile, detected domain and cleaning proposals.
          Dataset metadata is loaded from the backend registry and remains available across browser sessions.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        {/* Upload dropzone */}
        <Card instrument className="lg:col-span-2">
          <CardHeader
            title="Upload dataset"
            subtitle="CSV · XLSX · JSON · TSV · Parquet — max 50 MB"
          />
          <CardBody>
            <div
              role="button"
              tabIndex={0}
              aria-label="Upload a dataset file. Drag and drop or press Enter to browse."
              onClick={() => inputRef.current?.click()}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  inputRef.current?.click();
                }
              }}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                handleFiles(event.dataTransfer.files);
              }}
              className={`grid-paper relative flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-10 text-center transition-colors ${
                dragging ? 'border-accent bg-accent-soft/40' : 'border-border hover:border-border-strong'
              }`}
            >
              <svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden="true">
                <circle cx="22" cy="22" r="17" stroke="var(--border-strong)" strokeDasharray="3 4" />
                <path
                  d="M22 28V14m0 0-5 5m5-5 5 5"
                  stroke="var(--accent)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="22" cy="35" r="1.6" fill="var(--measure)" />
              </svg>
              <p className="mt-3 text-sm font-medium text-text">Drag & drop a file here</p>
              <p className="mt-1 text-[13px] text-text-3">or click to browse your computer</p>
              <input
                ref={inputRef}
                type="file"
                accept={ACCEPTED}
                className="sr-only"
                onChange={(event) => handleFiles(event.target.files)}
              />
            </div>

            {upload.phase === 'uploading' && (
              <div className="mt-4" role="status">
                <div className="flex items-center justify-between text-[13px] text-text-2">
                  <span>{upload.message}</span>
                  <span className="mono-readout">{upload.progress}%</span>
                </div>
                <div
                  className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-3"
                  role="progressbar"
                  aria-valuenow={upload.progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-200"
                    style={{ width: `${upload.progress}%` }}
                  />
                </div>
              </div>
            )}

            {upload.phase === 'success' && upload.dataset && (
              <div className="mt-4 rounded-md border border-positive/30 bg-positive-soft px-3.5 py-3" role="status">
                <p className="flex items-center gap-2 text-[13px] font-medium text-positive">
                  <svg viewBox="0 0 14 14" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="m2.5 7.5 3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {upload.message}
                </p>
                <p className="mono-readout mt-1 text-[11px] text-text-2">
                  {upload.dataset.original_filename} · {formatBytes(upload.dataset.file_size)} · id {upload.dataset.dataset_id}
                </p>
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-2.5"
                  onClick={() => {
                    setActive(upload.dataset!.dataset_id);
                    window.location.assign(`/datasets/${upload.dataset!.dataset_id}`);
                  }}
                >
                  Open dataset workspace →
                </Button>
              </div>
            )}

            {upload.phase === 'error' && (
              <div className="mt-4" role="alert">
                <ErrorState title="Upload failed" message={upload.message} />
              </div>
            )}

            {isDemo && (
              <div className="mt-4 rounded-md border border-measure/30 bg-measure-soft/60 px-3.5 py-3">
                <p className="flex items-center gap-2 text-[13px] text-measure">
                  <DemoBadge />
                  <span>Demo Mode active — register a sample dataset to explore the workspace with labeled fixtures.</span>
                </p>
                <Button size="sm" variant="secondary" className="mt-2.5" onClick={handleDemoUpload}>
                  Register demo dataset
                </Button>
              </div>
            )}
          </CardBody>
        </Card>

        {/* Dataset registry */}
        <Card instrument className="lg:col-span-3">
          <CardHeader
            title="Your datasets"
            subtitle="Persisted in the backend registry"
            actions={
              datasets.length > 0 ? (
                <span className="mono-readout text-[11px] text-text-3">{datasets.length} registered</span>
              ) : undefined
            }
          />
          <CardBody>
            {datasets.length === 0 ? (
              <p className="rounded-md border border-dashed border-border px-4 py-8 text-center text-sm text-text-3">
                Nothing uploaded yet. Your first dataset unlocks profiling, domain
                detection, cleaning and the AI analyst.
              </p>
            ) : (
              <ul role="list" className="divide-y divide-border/70">
                {datasets.map((dataset) => (
                  <li key={dataset.dataset_id} className="flex items-center gap-3 py-3">
                    <Badge tone="copper">{dataset.file_format.toUpperCase()}</Badge>
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/datasets/${dataset.dataset_id}`}
                        className="block truncate text-sm font-medium text-text hover:text-accent"
                      >
                        {formatBugPreservingName(dataset.original_filename)}
                      </Link>
                      <p className="mono-readout mt-0.5 text-[11px] text-text-3">
                        {formatBytes(dataset.file_size)} · uploaded {formatDate(dataset.uploaded_at)}
                      </p>
                    </div>
                    {dataset.dataset_id === activeDatasetId ? (
                      <Badge tone="positive">Active</Badge>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => setActive(dataset.dataset_id)}>
                        Set active
                      </Button>
                    )}
                    <button
                      disabled={deletingDatasetId === dataset.dataset_id}
                      onClick={async () => {
                        const confirmed = window.confirm(
                          `Permanently delete "${dataset.original_filename}" from the backend? This also removes its stored file. This cannot be undone.`,
                        );
                        if (!confirmed) return;
                        setDeletingDatasetId(dataset.dataset_id);
                        try {
                          await deleteDataset(dataset.dataset_id);
                          forget(dataset.dataset_id);
                          const refreshed = await fetchDatasets();
                          replaceAll(refreshed.datasets);
                          toast(`Deleted ${dataset.original_filename}`, 'success');
                        } catch (error) {
                          toast(error instanceof Error ? error.message : 'Dataset deletion failed', 'error');
                        } finally {
                          setDeletingDatasetId(null);
                        }
                      }}
                      aria-label={`Delete dataset ${dataset.original_filename}`}
                      title="Permanently delete dataset"
                      className="rounded p-1.5 text-text-3 hover:bg-caution-soft hover:text-caution disabled:opacity-50"
                    >
                      <svg viewBox="0 0 14 14" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                        <path d="M2 4h10M5.5 4V2.5h3V4m-6.5 0 .7 8h6.6l.7-8M5.8 6.5v3.5m2.4-3.5v3.5" strokeLinecap="round" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs leading-relaxed text-text-3">
              Deleting a dataset permanently removes its backend registry entry and stored file.
            </p>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

function fileToForm(file: File): FormData {
  const form = new FormData();
  form.append('file', file, file.name);
  return form;
}
