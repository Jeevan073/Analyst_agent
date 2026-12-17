/**
 * Exports API — verified endpoints only.
 * POST /api/exports/table      { data, format }
 * POST /api/exports/chart      { data, x_column, y_column, title }
 * POST /api/exports/report     { title, summary, table, sections }
 * POST /api/exports/dashboard  { title, summary, table }
 * GET  /api/exports/{id}/download
 */

import type { ExportResponse } from '@/types/api';
import { apiDownload, apiPost } from './client';

export interface TableExportPayload {
  data: Record<string, unknown>[];
  format: 'csv' | 'pdf';
}

export interface ChartExportPayload {
  data: Record<string, unknown>[];
  x_column: string;
  y_column: string;
  title: string;
}

export interface ReportExportPayload {
  title: string;
  summary: string;
  table: unknown[][];
  sections: string[];
}

export interface DashboardExportPayload {
  title: string;
  summary: string;
  table: unknown[][];
}

export function exportTable(payload: TableExportPayload): Promise<ExportResponse> {
  return apiPost<ExportResponse>('/exports/table', payload);
}

export function exportChart(payload: ChartExportPayload): Promise<ExportResponse> {
  return apiPost<ExportResponse>('/exports/chart', payload);
}

export function exportReport(payload: ReportExportPayload): Promise<ExportResponse> {
  return apiPost<ExportResponse>('/exports/report', payload);
}

export function exportDashboard(payload: DashboardExportPayload): Promise<ExportResponse> {
  return apiPost<ExportResponse>('/exports/dashboard', payload);
}

/** Download a registered export by its real download_url from the backend. */
export function downloadExport(result: ExportResponse): Promise<void> {
  return apiDownload(result.download_url, result.filename);
}
