/**
 * Analytics API — verified endpoints only.
 * POST /api/datasets/{id}/analytics
 */

import type { AnalyticsRequest, AnalyticsResponse } from '@/types/api';
import { apiPost } from './client';

export function runAnalytics(
  datasetId: string,
  request: AnalyticsRequest,
): Promise<AnalyticsResponse> {
  return apiPost<AnalyticsResponse>(
    `/datasets/${datasetId}/analytics`,
    {
      operation: request.operation,
      column: request.column ?? null,
      group_by: request.group_by ?? null,
      filters: request.filters ?? [],
      sort_by: request.sort_by ?? null,
      ascending: request.ascending ?? true,
      limit: request.limit ?? 100,
    },
    120_000,
  );
}
