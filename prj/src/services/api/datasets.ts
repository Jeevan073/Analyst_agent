/**
 * Dataset API — verified endpoints only.
 * GET  /api/datasets
 * POST /api/datasets/upload
 * GET  /api/datasets/{id}/profile
 * POST /api/datasets/{id}/domain          (auto detect or manual assign)
 * GET  /api/datasets/{id}/domain
 * POST /api/datasets/{id}/cleaning/proposals
 * POST /api/datasets/{id}/cleaning/apply
 */

import type {
  CleaningApplyResponse,
  CleaningProposalsResponse,
  DatasetListResponse,
  Domain,
  DomainAssignResponse,
  DomainDetectResponse,
  DomainGetResponse,
  EdaResponse,
  ProfileResponse,
  UploadResponse,
} from '@/types/api';
import { apiDelete, apiGet, apiPost, apiPostForm } from './client';

export function fetchDatasets(): Promise<DatasetListResponse> {
  return apiGet<DatasetListResponse>('/datasets');
}

export function uploadDataset(file: File): Promise<UploadResponse> {
  const form = new FormData();
  form.append('file', file);
  return apiPostForm<UploadResponse>('/datasets/upload', form, 180_000);
}

export function fetchProfile(datasetId: string): Promise<ProfileResponse> {
  return apiGet<ProfileResponse>(`/datasets/${datasetId}/profile`);
}

/** Automatic domain detection (no request body). */
export function detectDomain(datasetId: string): Promise<DomainDetectResponse> {
  return apiPost<DomainDetectResponse>(`/datasets/${datasetId}/domain`);
}

/** Manual domain assignment. */
export function assignDomain(datasetId: string, domain: Domain): Promise<DomainAssignResponse> {
  return apiPost<DomainAssignResponse>(`/datasets/${datasetId}/domain`, { domain });
}

export function getDomain(datasetId: string): Promise<DomainGetResponse> {
  return apiGet<DomainGetResponse>(`/datasets/${datasetId}/domain`);
}

export function fetchCleaningProposals(datasetId: string): Promise<CleaningProposalsResponse> {
  return apiPost<CleaningProposalsResponse>(`/datasets/${datasetId}/cleaning/proposals`);
}

export function applyCleaning(
  datasetId: string,
  approvedProposalIds: string[],
): Promise<CleaningApplyResponse> {
  return apiPost<CleaningApplyResponse>(`/datasets/${datasetId}/cleaning/apply`, {
    approved_proposal_ids: approvedProposalIds,
  });
}


/** Permanently delete a dataset from the backend registry and storage. */
export function deleteDataset(datasetId: string): Promise<{ message: string; dataset_id: string }> {
  return apiDelete<{ message: string; dataset_id: string }>(`/datasets/${datasetId}`);
}


/** Fetch factual, chart-ready EDA results for the selected dataset. */
export function fetchEda(datasetId: string, bins = 20): Promise<EdaResponse> {
  return apiGet<EdaResponse>(`/datasets/${datasetId}/eda?bins=${bins}`);
}
