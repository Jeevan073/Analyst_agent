/**
 * AI Agent API — verified endpoint only.
 * POST /api/agent/analyze  (AgentRequest → AgentResponse)
 *
 * The agent supports 'aggregate' and 'profile' intents. Other intents
 * (trend, compare, chart, clean) return a backend error which the UI
 * explains honestly instead of simulating.
 */

import type { AgentRequest, AgentResponse } from '@/types/api';
import { apiPost } from './client';

export function analyzeWithAgent(request: AgentRequest): Promise<AgentResponse> {
  return apiPost<AgentResponse>('/agent/analyze', request, 180_000);
}
