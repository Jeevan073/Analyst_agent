/** Shared AI-analyst feature types (avoids circular page↔message imports). */

import type { AgentResponse } from '@/types/api';
import type { NormalizedResult } from '@/types/analysis';

export interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text?: string;
  agent?: AgentResponse;
  result?: NormalizedResult | null;
  demo: boolean;
  error?: string;
  pending?: boolean;
}
