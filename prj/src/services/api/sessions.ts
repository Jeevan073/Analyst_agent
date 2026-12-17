/**
 * Sessions API — verified endpoints only.
 * POST /api/sessions
 * GET  /api/sessions
 * POST /api/sessions/{id}/messages
 * GET  /api/sessions/{id}/history
 */

import type {
  SaveMessageResponse,
  SessionCreateResponse,
  SessionHistoryResponse,
  SessionListResponse,
} from '@/types/api';
import { apiDelete, apiGet, apiPost } from './client';

export function createSession(
  title: string,
  datasetId: string | null,
): Promise<SessionCreateResponse> {
  return apiPost<SessionCreateResponse>('/sessions', {
    title,
    dataset_id: datasetId,
  });
}

export function listSessions(): Promise<SessionListResponse> {
  return apiGet<SessionListResponse>('/sessions');
}

export function saveMessage(
  sessionId: string,
  role: 'user' | 'assistant' | 'system',
  content: string,
): Promise<SaveMessageResponse> {
  return apiPost<SaveMessageResponse>(`/sessions/${sessionId}/messages`, { role, content });
}

export function fetchSessionHistory(sessionId: string): Promise<SessionHistoryResponse> {
  return apiGet<SessionHistoryResponse>(`/sessions/${sessionId}/history`);
}

/** Permanently delete one saved conversation and its messages. */
export function deleteSession(sessionId: string): Promise<{ message: string; session_id: string }> {
  return apiDelete<{ message: string; session_id: string }>(`/sessions/${sessionId}`);
}
