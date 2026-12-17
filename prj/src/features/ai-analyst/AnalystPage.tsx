/**
 * AI Analyst — natural-language workspace over the active dataset.
 * Uses the verified POST /api/agent/analyze endpoint plus the sessions API
 * for history. In Demo Mode, canned fixtures are used and always labeled.
 *
 * The agent supports aggregate, grouped trend, category comparison and profile
 * analysis. Unsupported chart-generation and cleaning intents remain explicit.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { analyzeWithAgent } from '@/services/api/agent';
import { createSession, deleteSession, fetchSessionHistory, listSessions, saveMessage } from '@/services/api/sessions';
import { fetchProfile, getDomain } from '@/services/api/datasets';
import { effectiveMode } from '@/services/api/mode';
import { demoAgentResponse } from '@/services/api/demo/fixtures';
import { normalizeAgentResults } from '@/services/api/normalizers';
import { getActiveDataset, useDatasetStore } from '@/stores/datasets';
import type { Domain, ProfileResponse, SessionSummary } from '@/types/api';
import { Button } from '@/components/common/Button';
import { Badge, DemoBadge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/states';
import { WaveLoader } from '@/components/scientific/WaveLoader';
import { useToast } from '@/components/common/Toast';
import { AgentMessage } from './AgentMessage';
import type { ChatTurn } from './types';

function buildSuggestions(
  _domain: Domain | null,
  profile: ProfileResponse | undefined,
): string[] {
  const columns = profile?.profile.columns ?? [];
  if (!columns.length) {
    return [
      'Give me an overview of this dataset.',
      'Are there any missing values or duplicate rows?',
      'Which columns are numerical, categorical and date fields?',
    ];
  }

  type Column = (typeof columns)[number];
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const tokens = (value: string) => normalize(value).split('_').filter(Boolean);
  const isNumericType = (type: string) => /int|float|double|decimal|numeric|number|long|short/i.test(type);
  const isDateColumn = (column: Column) =>
    /date|timestamp|datetime/i.test(column.data_type) ||
    tokens(column.column_name).some((token) => ['date', 'datetime', 'timestamp'].includes(token));
  const isIdentifier = (column: Column) => {
    const nameTokens = tokens(column.column_name);
    const explicitId = nameTokens.some((token) =>
      ['id', 'uuid', 'guid', 'index', 'serial', 'row_number'].includes(token),
    );
    const nearUnique = profile.profile.total_rows > 0 &&
      column.unique_values / profile.profile.total_rows >= 0.98 &&
      column.unique_values > 20;
    return explicitId || (nearUnique && /code|number|key|ref/i.test(column.column_name));
  };

  const usable = columns.filter((column) => !isIdentifier(column));
  const numericColumns = usable.filter((column) =>
    isNumericType(column.data_type) && column.unique_values > 1,
  );
  const dateColumns = usable.filter(isDateColumn);
  const dimensions = usable.filter((column) =>
    !isNumericType(column.data_type) && !isDateColumn(column) && column.unique_values > 1,
  );

  // Rank fields by broadly reusable analytical roles, not by a named industry.
  // Outcome/measure terms outrank identifiers, descriptive attributes and
  // supporting context such as age or experience.
  const metricScore = (column: Column) => {
    const name = tokens(column.column_name);
    let score = 0;
    if (name.some((token) => ['amount', 'value', 'revenue', 'sales', 'profit', 'price', 'cost', 'salary', 'income', 'total', 'balance'].includes(token))) score += 35;
    if (name.some((token) => ['duration', 'time', 'score', 'rating', 'rate', 'percentage', 'percent', 'quantity', 'volume', 'count', 'weight'].includes(token))) score += 25;
    if (name.some((token) => ['distance', 'experience', 'age', 'year', 'latitude', 'longitude', 'id', 'index'].includes(token))) score -= 15;
    if (name.some((token) => ['target', 'outcome', 'result', 'performance', 'delivery', 'response', 'completion', 'elapsed', 'turnaround'].includes(token))) score += 15;
    if (name.some((token) => ['preparation', 'setup', 'input', 'initial', 'planned'].includes(token))) score -= 5;
    const cardinality = profile.profile.total_rows
      ? column.unique_values / profile.profile.total_rows
      : 0;
    if (cardinality > 0.9 && column.unique_values > 30) score -= 5;
    if (column.missing_percentage > 50) score -= 8;
    return score;
  };
  const metrics = [...numericColumns].sort((a, b) => metricScore(b) - metricScore(a));
  const primaryMetric = metrics[0];
  const secondaryMetric = metrics.find((column) => column.column_name !== primaryMetric?.column_name);

  const dimensionScore = (column: Column) => {
    const name = tokens(column.column_name);
    let score = 0;
    if (name.some((token) => ['category', 'type', 'group', 'segment', 'region', 'department', 'status', 'class', 'level', 'channel', 'mode', 'team', 'tier'].includes(token))) score += 20;
    if (name.some((token) => ['name', 'description', 'comment', 'address', 'email', 'phone'].includes(token))) score -= 12;
    const count = column.unique_values;
    // Prefer dimensions with enough groups to compare, but avoid free-text
    // columns with hundreds/thousands of distinct values.
    if (count >= 2 && count <= 20) score += 12;
    else if (count <= 50) score += 4;
    else score -= 15;
    if (column.missing_percentage > 50) score -= 8;
    return score;
  };
  const rankedDimensions = [...dimensions].sort((a, b) => dimensionScore(b) - dimensionScore(a));
  const primaryDimension = rankedDimensions[0];
  const secondaryDimension = rankedDimensions.find((column) => column.column_name !== primaryDimension?.column_name);
  const primaryDate = dateColumns[0];

  const prompts = [
    'Give me an overview of this dataset.',
    'Are there any missing values or duplicate rows?',
    'Which columns are numerical, categorical and date fields?',
  ];

  if (primaryMetric) {
    prompts.push(`Summarize ${primaryMetric.column_name} with its average, minimum and maximum.`);
  } else if (primaryDimension) {
    prompts.push(`Show the distribution of records across ${primaryDimension.column_name}.`);
  }

  if (primaryMetric && primaryDimension) {
    prompts.push(`Compare average ${primaryMetric.column_name} across ${primaryDimension.column_name}.`);
    prompts.push(`Which ${primaryDimension.column_name} has the highest average ${primaryMetric.column_name}?`);
  } else if (primaryMetric) {
    prompts.push(`Show the distribution of ${primaryMetric.column_name}.`);
  } else if (secondaryDimension) {
    prompts.push(`Compare record counts across ${secondaryDimension.column_name}.`);
  }

  if (primaryMetric && primaryDate) {
    prompts.push(`Show how ${primaryMetric.column_name} changes over ${primaryDate.column_name}.`);
  } else if (secondaryMetric && primaryDimension) {
    prompts.push(`Compare ${secondaryMetric.column_name} across ${primaryDimension.column_name}.`);
  } else if (secondaryDimension) {
    prompts.push(`Show the distribution of records across ${secondaryDimension.column_name}.`);
  }

  return [...new Set(prompts)].slice(0, 6);
}

export default function AnalystPage() {
  const { activeDatasetId, datasets } = useDatasetStore();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const isDemo = effectiveMode() === 'demo';

  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [question, setQuestion] = useState('');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const activeDataset = datasets.find((d) => d.dataset_id === activeDatasetId) ?? null;

  const activeProfileQuery = useQuery({
    queryKey: ['analyst-profile', activeDatasetId],
    queryFn: () => fetchProfile(activeDatasetId!),
    enabled: Boolean(activeDatasetId) && !isDemo,
    staleTime: 60_000,
  });
  const activeDomainQuery = useQuery({
    queryKey: ['analyst-domain', activeDatasetId],
    queryFn: () => getDomain(activeDatasetId!),
    enabled: Boolean(activeDatasetId) && !isDemo,
    staleTime: 60_000,
  });
  const suggestions = buildSuggestions(
    isDemo ? 'sales' : (activeDomainQuery.data?.assigned_domain ?? null),
    isDemo ? undefined : activeProfileQuery.data,
  );

  // Sessions list (live mode only)
  const sessionsQuery = useQuery({
    queryKey: ['sessions', isDemo],
    queryFn: async () => {
      if (isDemo) {
        const { DEMO_SESSIONS } = await import('@/services/api/demo/fixtures');
        return DEMO_SESSIONS;
      }
      return listSessions();
    },
    enabled: isDemo || effectiveMode() === 'live',
  });

  // Load an existing session's history
  const historyQuery = useQuery({
    queryKey: ['session-history', sessionId, isDemo],
    queryFn: () => fetchSessionHistory(sessionId!),
    enabled: sessionId !== null && !isDemo,
  });

  useEffect(() => {
    if (historyQuery.data && turns.length === 0) {
      const mapped: ChatTurn[] = historyQuery.data.messages.map((message) => ({
        id: message.message_id,
        role: message.role === 'user' ? 'user' : 'assistant',
        text: message.content,
        demo: false,
      }));
      setTurns(mapped);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [historyQuery.data]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [turns.length, turns[turns.length - 1]?.pending]);

  const analyzeMutation = useMutation({
    mutationFn: async (payload: { question: string }) => {
      const dataset = getActiveDataset();
      if (!dataset) throw new Error('Select an active dataset first (header selector or Dataset Intelligence).');

      if (isDemo) {
        await new Promise((resolve) => setTimeout(resolve, 900));
        return demoAgentResponse(payload.question);
      }

      // Provide the dataset profile so the planner has schema context.
      let datasetProfile: AgentRequest_profile | undefined;
      try {
        const profile = await fetchProfile(dataset.dataset_id);
        datasetProfile = toAgentProfile(profile);
      } catch {
        datasetProfile = undefined; // agent fetches it itself
      }

      return analyzeWithAgent({
        question: payload.question,
        dataset_id: dataset.dataset_id,
        domain: await resolveDomain(dataset.dataset_id),
        dataset_profile: datasetProfile,
        session_id: sessionId ?? undefined,
      });
    },
    onMutate: (payload) => {
      const id = `turn_${Date.now()}`;
      setTurns((current) => [
        ...current,
        { id: `${id}_u`, role: 'user', text: payload.question, demo: isDemo },
        { id, role: 'assistant', demo: isDemo, pending: true },
      ]);
      return { id };
    },
    onSuccess: (agent, payload, context) => {
      const result = agent.results ? normalizeAgentResults(agent.results, activeDatasetId ?? '', isDemo ? 'demo' : 'live') : null;
      setTurns((current) =>
        current.map((turn) =>
          turn.id === context?.id ? { ...turn, pending: false, agent, result, text: agent.answer } : turn,
        ),
      );
      // Persist both sides of the exchange to the backend session store
      // (best-effort — sessions are an enhancement, not a requirement).
      if (sessionId) {
        saveMessage(sessionId, 'user', payload.question).catch(() => undefined);
        saveMessage(sessionId, 'assistant', agent.answer).catch(() => undefined);
        queryClient.invalidateQueries({ queryKey: ['sessions'] });
      }
    },
    onError: (error, _payload, context) => {
      const message = error instanceof Error ? error.message : 'Analysis failed.';
      setTurns((current) =>
        current.map((turn) => (turn.id === context?.id ? { ...turn, pending: false, error: message } : turn)),
      );
      toast(message, 'error');
    },
  });

  function submit(rawQuestion?: string) {
    const text = (rawQuestion ?? question).trim();
    if (!text || analyzeMutation.isPending) return;
    setQuestion('');
    analyzeMutation.mutate({ question: text });
  }

  const startSession = useCallback(async () => {
    if (isDemo || sessionId) return sessionId;
    try {
      const created = await createSession(
        activeDataset ? `Analysis — ${activeDataset.original_filename}` : 'Analytics session',
        activeDataset?.dataset_id ?? null,
      );
      setSessionId(created.session_id);
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      return created.session_id;
    } catch {
      return null; // sessions are an enhancement, not a requirement for analysis
    }
  }, [isDemo, sessionId, activeDataset, queryClient]);

  async function handleSubmitClick() {
    const text = question.trim();
    if (!text || analyzeMutation.isPending) return;
    await startSession();
    submit(text);
  }

  return (
    <div className="mx-auto flex h-[calc(100dvh-3.5rem)] max-w-6xl gap-5 px-4 sm:px-6">
      {/* Session sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-border pt-6 lg:flex" aria-label="Analysis sessions">
        <p className="mono-readout px-2 text-[10.5px] uppercase tracking-[0.14em] text-text-3">
          Sessions
        </p>
        <div className="mt-2 flex-1 space-y-0.5 overflow-y-auto">
          {sessionsQuery.data?.sessions?.length ? (
            sessionsQuery.data.sessions.map((session: SessionSummary) => (
              <div
                key={session.session_id}
                className={`flex w-full items-start gap-1 rounded-md px-2.5 py-2 text-[13px] transition-colors ${
                  sessionId === session.session_id
                    ? 'bg-ai-soft font-medium text-ai'
                    : 'text-text-2 hover:bg-surface-2'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSessionId(session.session_id);
                    setTurns([]);
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <span className="block line-clamp-1">{session.title}</span>
                  <span className="mono-readout text-[10px] text-text-3">
                    {session.message_count} messages
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Delete conversation ${session.title}`}
                  title="Delete conversation"
                  onClick={() => {
                    if (!window.confirm(`Delete “${session.title}” and its chat history?`)) return;
                    deleteSession(session.session_id)
                      .then(() => {
                        if (sessionId === session.session_id) {
                          setSessionId(null);
                          setTurns([]);
                        }
                        queryClient.invalidateQueries({ queryKey: ['sessions'] });
                        toast('Conversation deleted.', 'success');
                      })
                      .catch((error) => toast(error instanceof Error ? error.message : 'Could not delete conversation.', 'error'));
                  }}
                  className="shrink-0 rounded px-1 text-text-3 hover:bg-caution-soft hover:text-caution"
                >×</button>
              </div>
            ))
          ) : (
            <p className="px-2.5 py-2 text-[12px] leading-snug text-text-3">
              {isDemo
                ? 'Demo sessions are simulated in the conversation only.'
                : 'Sessions persist your conversation history via the backend.'}
            </p>
          )}
        </div>
        <button
          onClick={() => {
            setSessionId(null);
            setTurns([]);
          }}
          className="mb-4 rounded-md border border-border px-3 py-2 text-[13px] font-medium text-text-2 hover:border-border-strong hover:text-text"
        >
          + New conversation
        </button>
      </aside>

      {/* Conversation column */}
      <div className="flex min-w-0 flex-1 flex-col pt-6">
        {/* Context strip */}
        <div className="flex flex-wrap items-center gap-2 pb-3">
          {isDemo && <DemoBadge />}
          {activeDataset ? (
            <Badge tone="copper">
              Dataset: <span className="max-w-44 truncate">{activeDataset.original_filename}</span>
            </Badge>
          ) : (
            <Badge tone="caution">
              No active dataset —{' '}
              <Link to="/datasets" className="underline">upload one</Link>
            </Badge>
          )}
          <Badge tone="ai">Agent: analytics, trends, comparisons & profile</Badge>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto pb-4 pr-1" aria-live="polite">
          {turns.length === 0 ? (
            <EmptyState
              title="Ask your data a question"
              description="The agent plans an analysis, runs it through the analytics engine, and returns structured numbers — never invented ones."
              action={
                <div className="flex max-w-lg flex-wrap justify-center gap-1.5">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      onClick={() => submit(suggestion)}
                      disabled={!activeDatasetId}
                      className="rounded-full border border-border px-3 py-1.5 text-[12.5px] text-text-2 transition-colors hover:border-ai hover:text-ai disabled:opacity-40"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              }
            />
          ) : (
            turns.map((turn) => <AgentMessage key={turn.id} turn={turn} />)
          )}
        </div>

        {/* Composer */}
        <form
          className="sticky bottom-0 border-t border-border bg-bg/90 py-3 backdrop-blur-sm"
          onSubmit={(event) => {
            event.preventDefault();
            handleSubmitClick();
          }}
        >
          <div className="flex items-end gap-2">
            <div className="relative flex-1">
              <textarea
                rows={1}
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    handleSubmitClick();
                  }
                }}
                placeholder={
                  activeDatasetId
                    ? 'e.g. Show the average of a measure by category…'
                    : 'Select an active dataset first…'
                }
                aria-label="Ask the AI analyst a question"
                disabled={!activeDatasetId}
                className="max-h-32 w-full resize-none rounded-lg border border-border bg-surface px-3.5 py-2.5 text-sm text-text placeholder:text-text-3 focus:border-ai focus:outline-none focus:ring-2 focus:ring-ai/20 disabled:opacity-50"
              />
              {analyzeMutation.isPending && (
                <span className="pointer-events-none absolute bottom-3 right-3">
                  <WaveLoader width={80} />
                </span>
              )}
            </div>
            <Button
              type="submit"
              variant="ai"
              loading={analyzeMutation.isPending}
              disabled={!activeDatasetId || question.trim().length === 0}
            >
              Analyze
            </Button>
          </div>
          <p className="mt-1.5 px-1 text-[11px] text-text-3">
            Numerical values come from structured backend results. The agent executes
            aggregations, grouped trends, category comparisons and dataset-profile questions.
          </p>
        </form>
      </div>
    </div>
  );
}

type AgentRequest_profile = NonNullable<import('@/types/api').AgentRequest['dataset_profile']>;

function toAgentProfile(profile: ProfileResponse): AgentRequest_profile {
  return {
    dataset_id: profile.dataset_id,
    columns: profile.profile.columns.map((column) => ({
      name: column.column_name,
      data_type: column.data_type,
    })),
    row_count: profile.profile.total_rows,
    profile_data: profile.profile as unknown as Record<string, unknown>,
  };
}

/** Resolve the dataset's assigned domain; default to 'sales' when unset. */
async function resolveDomain(datasetId: string): Promise<Domain> {
  try {
    const { getDomain } = await import('@/services/api/datasets');
    const domain = await getDomain(datasetId);
    if (domain.assigned_domain) return domain.assigned_domain;
  } catch {
    /* fall through */
  }
  throw new Error(
    'No domain assigned for this dataset. Open the dataset workspace, run domain detection or assign a domain, then ask again.',
  );
}
