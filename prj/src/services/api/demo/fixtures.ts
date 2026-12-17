/**
 * DEMO FIXTURES — clearly labeled sample data.
 *
 * These fixtures exist ONLY for Demo Mode (backend offline or user-selected).
 * They are never mixed with live backend results: when Demo Mode is active
 * every surface that shows this data displays a "Demo data" badge.
 *
 * The fixture analytics values below were computed by hand from the small
 * sample table — they are illustrative, not live analytics.
 */

import type {
  AgentResponse,
  AnalyticsResponse,
  CleaningProposalsResponse,
  DatasetMetadata,
  DomainDetectResponse,
  DomainGetResponse,
  ProfileResponse,
  SessionListResponse,
} from '@/types/api';

export const DEMO_DATASETS: DatasetMetadata[] = [
  {
    dataset_id: 'demo_ds_retail',
    original_filename: 'demo_retail_sales_2025.csv',
    stored_filename: 'demo_retail_sales_2025.csv',
    file_format: 'csv',
    file_size: 48_112,
    file_path: '(demo fixture)',
    uploaded_at: '2026-12-10T09:24:00.000Z',
  },
];

export const DEMO_PROFILE: ProfileResponse = {
  dataset_id: 'demo_ds_retail',
  filename: 'demo_retail_sales_2025.csv',
  file_format: 'csv',
  profile: {
    total_rows: 24,
    total_columns: 6,
    duplicate_rows: 1,
    memory_usage_bytes: 5_940,
    quality: {
      score: 86,
      label: 'Rule-based data quality indicator',
      dimensions: { completeness: 92, uniqueness: 96, formatting: 100 },
      issues: [
        { type: 'missing_values', count: 6, message: '6 missing cells need review.' },
        { type: 'duplicate_rows', count: 1, message: '1 duplicate row detected.' },
      ],
    },
    columns: [
      {
        column_name: 'order_date',
        data_type: 'object',
        missing_values: 1,
        missing_percentage: 4.17,
        unique_values: 12,
        sample_values: ['2025-01-15', '2025-01-22', '2025-02-03'],
        minimum: null,
        maximum: null,
      },
      {
        column_name: 'region',
        data_type: 'object',
        missing_values: 0,
        missing_percentage: 0,
        unique_values: 4,
        sample_values: ['North', 'South', 'East', 'West'],
        minimum: null,
        maximum: null,
      },
      {
        column_name: 'product_category',
        data_type: 'object',
        missing_values: 0,
        missing_percentage: 0,
        unique_values: 3,
        sample_values: ['Electronics', 'Furniture', 'Apparel'],
        minimum: null,
        maximum: null,
      },
      {
        column_name: 'units_sold',
        data_type: 'int64',
        missing_values: 2,
        missing_percentage: 8.33,
        unique_values: 18,
        sample_values: ['12', '4', '27'],
        minimum: '2',
        maximum: '48',
      },
      {
        column_name: 'revenue',
        data_type: 'float64',
        missing_values: 0,
        missing_percentage: 0,
        unique_values: 22,
        sample_values: ['2398.8', '612.5', '8104.35'],
        minimum: '318.9',
        maximum: '12980.0',
      },
      {
        column_name: 'profit',
        data_type: 'float64',
        missing_values: 3,
        missing_percentage: 12.5,
        unique_values: 20,
        sample_values: ['479.76', '122.5', '1620.87'],
        minimum: '38.3',
        maximum: '3115.2',
      },
    ],
    preview: [
      { order_date: '2025-01-15', region: 'North', product_category: 'Electronics', units_sold: '12', revenue: '2398.8', profit: '479.76' },
      { order_date: '2025-01-22', region: 'South', product_category: 'Furniture', units_sold: '4', revenue: '612.5', profit: '122.5' },
      { order_date: '2025-02-03', region: 'East', product_category: 'Electronics', units_sold: '27', revenue: '8104.35', profit: '1620.87' },
      { order_date: '2025-02-11', region: 'West', product_category: 'Apparel', units_sold: '', revenue: '1105.0', profit: '221.0' },
      { order_date: '', region: 'North', product_category: 'Apparel', units_sold: '18', revenue: '2046.6', profit: '' },
    ],
  },
};

export const DEMO_DOMAIN_GET: DomainGetResponse = {
  dataset_id: 'demo_ds_retail',
  assigned_domain: 'sales',
  detection_method: 'automatic',
  updated_at: '2026-12-10T09:26:00.000Z',
};

export const DEMO_DOMAIN_DETECT: DomainDetectResponse = {
  dataset_id: 'demo_ds_retail',
  suggested_domain: 'sales',
  candidate_domain: 'sales',
  confidence: 0.86,
  is_ambiguous: false,
  runner_up_domain: 'finance',
  reason: 'Sales-related columns such as revenue, units sold, region and product category provide the strongest match.',
  detection_method: 'automatic',
  scores: { sales: 6, finance: 1, enterprise: 0, medical: 0 },
  matched_columns: {
    sales: ['region', 'product_category', 'units_sold', 'revenue', 'profit', 'order_date'],
    finance: ['profit'],
    enterprise: [],
    medical: [],
  },
};

export const DEMO_CLEANING: CleaningProposalsResponse = {
  dataset_id: 'demo_ds_retail',
  total_rows: 24,
  total_columns: 6,
  total_proposals: 3,
  proposals: [
    {
      proposal_id: 'fill_missing:units_sold',
      issue: 'missing_values',
      column: 'units_sold',
      affected_rows: 2,
      suggested_action: 'Fill missing values using median',
      strategy: 'median',
    },
    {
      proposal_id: 'fill_missing:profit',
      issue: 'missing_values',
      column: 'profit',
      affected_rows: 3,
      suggested_action: 'Fill missing values using median',
      strategy: 'median',
    },
    {
      proposal_id: 'remove_duplicates',
      issue: 'duplicate_rows',
      column: null,
      affected_rows: 1,
      suggested_action: 'Remove duplicate rows',
      strategy: 'drop_duplicates',
    },
  ],
};

/** Precomputed demo analytics results (hand-computed from the fixture table). */
export const DEMO_ANALYTICS: Record<string, AnalyticsResponse> = {
  'sum:revenue::region': {
    dataset_id: 'demo_ds_retail',
    filename: 'demo_retail_sales_2025.csv',
    operation: 'sum',
    column: 'revenue',
    group_by: 'region',
    filtered_rows: 24,
    result_count: 4,
    results: [
      { region: 'North', result: 18342.4 },
      { region: 'South', result: 9426.15 },
      { region: 'East', result: 21576.9 },
      { region: 'West', result: 12673.2 },
    ],
  },
  'sum:profit::product_category': {
    dataset_id: 'demo_ds_retail',
    filename: 'demo_retail_sales_2025.csv',
    operation: 'sum',
    column: 'profit',
    group_by: 'product_category',
    filtered_rows: 24,
    result_count: 3,
    results: [
      { product_category: 'Electronics', result: 4486.9 },
      { product_category: 'Furniture', result: 1987.45 },
      { product_category: 'Apparel', result: 1473.8 },
    ],
  },
  'sum:revenue::order_date': {
    dataset_id: 'demo_ds_retail',
    filename: 'demo_retail_sales_2025.csv',
    operation: 'sum',
    column: 'revenue',
    group_by: 'order_date',
    filtered_rows: 24,
    result_count: 12,
    results: [
      { order_date: '2025-01', result: 8414.3 },
      { order_date: '2025-02', result: 10893.75 },
      { order_date: '2025-03', result: 6780.2 },
      { order_date: '2025-04', result: 5126.6 },
      { order_date: '2025-05', result: 7412.85 },
      { order_date: '2025-06', result: 6301.4 },
      { order_date: '2025-07', result: 5894.1 },
      { order_date: '2025-08', result: 6987.55 },
      { order_date: '2025-09', result: 7753.3 },
      { order_date: '2025-10', result: 8206.45 },
      { order_date: '2025-11', result: 9631.2 },
      { order_date: '2025-12', result: 12036.55 },
    ],
  },
  'sum:revenue:::': {
    dataset_id: 'demo_ds_retail',
    filename: 'demo_retail_sales_2025.csv',
    operation: 'sum',
    column: 'revenue',
    filtered_rows: 24,
    result: 62018.65,
  },
  'sum:profit:::': {
    dataset_id: 'demo_ds_retail',
    filename: 'demo_retail_sales_2025.csv',
    operation: 'sum',
    column: 'profit',
    filtered_rows: 24,
    result: 7948.15,
  },
  'sum:units_sold:::': {
    dataset_id: 'demo_ds_retail',
    filename: 'demo_retail_sales_2025.csv',
    operation: 'sum',
    column: 'units_sold',
    filtered_rows: 24,
    result: 268,
  },
  'mean:revenue:::': {
    dataset_id: 'demo_ds_retail',
    filename: 'demo_retail_sales_2025.csv',
    operation: 'mean',
    column: 'revenue',
    filtered_rows: 24,
    result: 2584.11,
  },
  'count_rows:::': {
    dataset_id: 'demo_ds_retail',
    filename: 'demo_retail_sales_2025.csv',
    operation: 'count_rows',
    column: null,
    filtered_rows: 24,
    result: 24,
  },
  'max:revenue::product_category': {
    dataset_id: 'demo_ds_retail',
    filename: 'demo_retail_sales_2025.csv',
    operation: 'max',
    column: 'revenue',
    group_by: 'product_category',
    filtered_rows: 24,
    result_count: 3,
    results: [
      { product_category: 'Electronics', result: 12980.0 },
      { product_category: 'Furniture', result: 3418.6 },
      { product_category: 'Apparel', result: 2640.75 },
    ],
  },
};

export const DEMO_SESSIONS: SessionListResponse = {
  total_sessions: 1,
  sessions: [
    {
      session_id: 'sess_demo_1',
      title: 'Demo analytics session',
      dataset_id: 'demo_ds_retail',
      created_at: '2026-12-10T09:30:00.000Z',
      message_count: 0,
    },
  ],
};

const DEMO_ANSWERS: Record<string, AgentResponse> = {
  'what is the total sales?': {
    status: 'success',
    answer:
      'The total revenue is 62,018.65 across all 24 records in the demo dataset.',
    plan: {
      intent: 'aggregate',
      operation: 'sum',
      column: 'revenue',
      group_by: null,
      filters: [],
      sort_by: null,
      ascending: true,
      limit: 100,
      needs_clarification: false,
      clarification_question: null,
      assumptions: ['Interpreted "sales" as the revenue column.'],
    },
    results: { operation: 'sum', column: 'revenue', filtered_rows: 24, result: 62018.65 },
    source_ids: [],
    warnings: [],
  },
  'show sales by region': {
    status: 'success',
    answer:
      'Total revenue by region:\n- North: 18,342.40\n- South: 9,426.15\n- East: 21,576.90\n- West: 12,673.20\n\nThe highest result is East at 21,576.90.',
    plan: {
      intent: 'aggregate',
      operation: 'sum',
      column: 'revenue',
      group_by: 'region',
      filters: [],
      sort_by: null,
      ascending: true,
      limit: 100,
      needs_clarification: false,
      clarification_question: null,
      assumptions: ['Interpreted "sales" as the revenue column.'],
    },
    results: {
      operation: 'sum',
      group_by: 'region',
      column: 'revenue',
      filtered_rows: 24,
      result_count: 4,
      results: [
        { region: 'North', result: 18342.4 },
        { region: 'South', result: 9426.15 },
        { region: 'East', result: 21576.9 },
        { region: 'West', result: 12673.2 },
      ],
    },
    source_ids: [],
    warnings: [],
  },
  default: {
    status: 'needs_clarification',
    answer:
      'In Demo Mode only a small set of sample questions is available (total sales, sales by region, monthly trends, category comparison). Connect the backend for full analysis.',
    plan: {
      intent: 'aggregate',
      operation: 'sum',
      column: 'revenue',
      group_by: null,
      filters: [],
      sort_by: null,
      ascending: true,
      limit: 100,
      needs_clarification: true,
      clarification_question: 'Try one of the suggested demo questions, or connect the backend.',
      assumptions: [],
    },
    results: null,
    source_ids: [],
    warnings: ['Demo Mode: this response is a canned fixture, not a live analysis.'],
  },
};

export function demoAgentResponse(question: string): AgentResponse {
  const key = question.trim().toLowerCase();
  if (DEMO_ANSWERS[key]) return DEMO_ANSWERS[key];
  if (key.includes('trend') || key.includes('monthly')) {
    return {
      status: 'success',
      answer:
        'Monthly revenue trend across the demo dataset (12 months, Jan–Dec 2025), peaking in December at 12,036.55.',
      plan: {
        intent: 'aggregate',
        operation: 'sum',
        column: 'revenue',
        group_by: 'order_date',
        filters: [],
        sort_by: null,
        ascending: true,
        limit: 100,
        needs_clarification: false,
        clarification_question: null,
        assumptions: ['Grouped orders by month of order_date.'],
      },
      results: DEMO_ANALYTICS['sum:revenue::order_date'] as unknown as Record<string, unknown>,
      source_ids: [],
      warnings: [],
    };
  }
  if (key.includes('category') || key.includes('profit')) {
    return {
      status: 'success',
      answer:
        'Total profit by product category:\n- Electronics: 4,486.90\n- Furniture: 1,987.45\n- Apparel: 1,473.80',
      plan: {
        intent: 'aggregate',
        operation: 'sum',
        column: 'profit',
        group_by: 'product_category',
        filters: [],
        sort_by: null,
        ascending: true,
        limit: 100,
        needs_clarification: false,
        clarification_question: null,
        assumptions: [],
      },
      results: DEMO_ANALYTICS['sum:profit::product_category'] as unknown as Record<string, unknown>,
      source_ids: [],
      warnings: [],
    };
  }
  return DEMO_ANSWERS.default;
}
