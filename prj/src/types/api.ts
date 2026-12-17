/**
 * Verified backend contracts.
 * Every type here mirrors a real FastAPI response shape read from the
 * backend source (backend/app/services/*, ai_agent/contracts.py).
 * Do not add fields the backend does not return.
 */

export type Domain = 'sales' | 'finance' | 'enterprise' | 'medical' | 'real_estate';

export const DOMAINS: Domain[] = ['sales', 'finance', 'enterprise', 'medical', 'real_estate'];

/* ---------------- Dataset upload ---------------- */

export interface DatasetMetadata {
  dataset_id: string;
  original_filename: string;
  stored_filename: string;
  file_format: string;
  file_size: number;
  file_path: string;
  uploaded_at: string;
}

export interface DatasetListResponse {
  total_datasets: number;
  datasets: DatasetMetadata[];
}

export interface UploadResponse {
  message: string;
  dataset: DatasetMetadata;
}

/* ---------------- Dataset profile ---------------- */

export interface ProfileColumn {
  column_name: string;
  data_type: string;
  missing_values: number;
  missing_percentage: number;
  unique_values: number;
  sample_values: string[];
  minimum: string | null;
  maximum: string | null;
}

export interface DatasetProfile {
  total_rows: number;
  total_columns: number;
  duplicate_rows: number;
  memory_usage_bytes: number;
  quality: {
    score: number;
    label: string;
    dimensions: {
      completeness: number;
      uniqueness: number;
      formatting: number;
    };
    issues: { type: string; count: number; message: string }[];
  };
  columns: ProfileColumn[];
  preview: Record<string, string>[];
}

export interface ProfileResponse {
  dataset_id: string;
  filename: string;
  file_format: string;
  profile: DatasetProfile;
}

/* ---------------- Domain detection ---------------- */

/** POST response when no body is sent (automatic detection). */
export interface DomainDetectResponse {
  dataset_id: string;
  suggested_domain: Domain | 'unknown';
  candidate_domain: Domain | 'unknown';
  confidence: number;
  is_ambiguous: boolean;
  runner_up_domain: Domain | null;
  reason: string;
  detection_method: 'automatic';
  scores: Partial<Record<Domain, number>>;
  matched_columns: Partial<Record<Domain, string[]>>;
}

/** POST response when a domain is explicitly assigned (manual). */
export interface DomainAssignResponse {
  dataset_id: string;
  assigned_domain: Domain;
  detection_method: 'manual';
  message: string;
}

/** GET response for the currently assigned domain. */
export interface DomainGetResponse {
  dataset_id: string;
  assigned_domain: Domain | null;
  detection_method?: string;
  updated_at?: string;
  message?: string;
}

/* ---------------- Cleaning ---------------- */

export interface CleaningProposal {
  proposal_id: string;
  issue: string;
  column: string | null;
  affected_rows: number;
  suggested_action: string;
  strategy: string;
}

export interface CleaningProposalsResponse {
  dataset_id: string;
  total_rows: number;
  total_columns: number;
  total_proposals: number;
  proposals: CleaningProposal[];
}

export interface CleaningChange {
  proposal_id: string;
  issue: string;
  column: string | null;
  action: string;
  result: string;
}

export interface CleaningApplyResponse {
  dataset?: DatasetMetadata;
  cleaned_id: string;
  source_dataset_id: string;
  cleaned_file: string;
  file_format: string;
  original_rows: number;
  cleaned_rows: number;
  approved_operations: CleaningChange[];
  message: string;
}

/* ---------------- Analytics engine ---------------- */

export type AnalyticsOperation =
  | 'count'
  | 'count_rows'
  | 'sum'
  | 'mean'
  | 'median'
  | 'min'
  | 'max'
  | 'distinct_count';

export type FilterOperator =
  | 'eq'
  | 'neq'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'contains'
  | 'in';

export interface FilterCondition {
  column: string;
  operator: FilterOperator;
  value: unknown;
}

export interface AnalyticsRequest {
  operation: AnalyticsOperation;
  column?: string | null;
  group_by?: string | null;
  filters?: FilterCondition[];
  sort_by?: string | null;
  ascending?: boolean;
  limit?: number;
}

/** Grouped analytics result (group_by provided). */
export interface AnalyticsGroupedResult {
  dataset_id: string;
  filename: string;
  operation: AnalyticsOperation;
  group_by: string;
  column: string | null;
  filtered_rows: number;
  result_count: number;
  results: Record<string, unknown>[];
}

/** Scalar analytics result (no group_by). */
export interface AnalyticsScalarResult {
  dataset_id: string;
  filename: string;
  operation: AnalyticsOperation;
  column: string | null;
  filtered_rows: number;
  result: number | null;
}

export type AnalyticsResponse = AnalyticsGroupedResult | AnalyticsScalarResult;

/* ---------------- AI Agent ---------------- */

export type AgentIntent =
  | 'profile'
  | 'clean'
  | 'aggregate'
  | 'compare'
  | 'trend'
  | 'chart'
  | 'explain';

export interface AgentPlan {
  intent: AgentIntent;
  knowledge_question?: string | null;
  operation?: AnalyticsOperation | null;
  column?: string | null;
  group_by?: string | null;
  filters: FilterCondition[];
  sort_by?: string | null;
  ascending: boolean;
  limit: number;
  needs_clarification: boolean;
  clarification_question?: string | null;
  assumptions: string[];
}

export interface AgentResponse {
  status: 'success' | 'needs_clarification' | 'error';
  answer: string;
  plan: AgentPlan | null;
  results: Record<string, unknown> | null;
  source_ids: string[];
  warnings: string[];
}

export interface AgentRequest {
  question: string;
  dataset_id: string;
  domain: Domain;
  dataset_profile?: {
    dataset_id: string;
    columns: { name: string; data_type?: string | null; nullable?: boolean | null }[];
    row_count?: number | null;
    profile_data?: Record<string, unknown>;
  };
  session_id?: string;
}

/* ---------------- Sessions ---------------- */

export interface SessionCreateResponse {
  message: string;
  session_id: string;
  title: string;
  dataset_id: string | null;
}

export interface SessionSummary {
  session_id: string;
  title: string;
  dataset_id: string | null;
  created_at: string;
  message_count: number;
}

export interface SessionListResponse {
  total_sessions: number;
  sessions: SessionSummary[];
}

export interface SessionMessage {
  message_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  created_at: string;
}

export interface SessionHistoryResponse {
  session: {
    session_id: string;
    title: string;
    dataset_id: string | null;
    created_at: string;
  };
  message_count: number;
  messages: SessionMessage[];
}

export interface SaveMessageResponse {
  message: string;
  message_id: string;
  session_id: string;
  role: string;
}

/* ---------------- Exports ---------------- */

export interface ExportResponse {
  message: string;
  export_id: string;
  filename: string;
  format: string;
  download_url: string;
}

/* ---------------- Health ---------------- */

export interface HealthResponse {
  status: string;
  service: string;
}


/* ---------------- Exploratory data analysis ---------------- */

export interface EdaResponse {
  dataset_id: string;
  filename: string;
  row_count: number;
  column_count: number;
  numeric_column_count: number;
  categorical_column_count: number;
  identifier_columns: string[];
  identifier_column_count: number;
  missing_cell_count: number;
  duplicate_row_count: number;
  numeric_summary: {
    column: string; count: number; missing: number;
    mean: number | null; median: number | null; std: number | null;
    min: number | null; q1: number | null; q3: number | null;
    max: number | null; skewness: number | null;
  }[];
  categorical_summary: {
    column: string; count: number; missing: number; unique: number;
    top_values: { value: string; count: number }[];
  }[];
  distributions: Record<string, {
    type: 'histogram'; bins: { from: number | null; to: number | null; count: number }[];
  }>;
  outlier_summary: {
    column: string; method: string; lower_bound: number | null;
    upper_bound: number | null; outlier_count: number; outlier_percentage: number;
  }[];
  correlations: { column_x: string; column_y: string; correlation: number }[];
  numeric_sample: Record<string, number | null>[];
  date_columns: string[];
  date_numeric_series: {
    date_column: string; value_column: string; interval: 'day' | 'week' | 'month';
    points: { period: string; sum: number | null; mean: number | null; median: number | null; min: number | null; max: number | null; count: number }[];
  }[];
  grouped_comparisons: {
    category_column: string; value_column: string;
    groups: {
      category: string; sum: number | null; mean: number | null; median: number | null;
      min: number | null; max: number | null; count: number;
      box: [number | null, number | null, number | null, number | null, number | null];
    }[];
  }[];
}
