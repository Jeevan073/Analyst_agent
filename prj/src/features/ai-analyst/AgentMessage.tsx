/**
 * AgentMessage — renders one conversation turn:
 * user question, agent answer, plan card, structured chart, warnings,
 * clarification prompts and errors. All styling on the design system.
 */

import type { ChatTurn } from './types';
import { ChartPanel } from '@/features/visualization/ChartPanel';
import { Badge } from '@/components/common/Badge';
import { OrbitalLoader } from '@/components/scientific/OrbitalLoader';

export function AgentMessage({ turn }: { turn: ChatTurn }) {
  if (turn.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-lg rounded-br-sm border border-accent/25 bg-accent-soft/70 px-4 py-2.5 text-[14px] leading-relaxed text-text">
          {turn.text}
        </div>
      </div>
    );
  }

  // Assistant turn
  return (
    <div className="flex justify-start">
      <div className="flex w-full max-w-[92%] gap-3">
        {/* Agent avatar */}
        <div
          className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-full border border-ai/30 bg-ai-soft/60"
          aria-hidden="true"
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <circle cx="9" cy="9" r="2.2" fill="var(--ai)" />
            <ellipse cx="9" cy="9" rx="7.5" ry="3.2" stroke="var(--ai)" strokeWidth="1.1" transform="rotate(-24 9 9)" />
            <ellipse cx="9" cy="9" rx="7.5" ry="3.2" stroke="var(--measure)" strokeWidth="1.1" transform="rotate(48 9 9)" opacity="0.7" />
          </svg>
        </div>

        <div className="min-w-0 flex-1 space-y-2.5">
          {turn.pending && (
            <div className="rounded-lg border border-ai/25 bg-ai-soft/40 px-4 py-3">
              <OrbitalLoader tone="ai" label="Planning analysis and running the engine…" />
            </div>
          )}

          {turn.error && (
            <div className="rounded-lg border border-caution/40 bg-caution-soft/60 px-4 py-3" role="alert">
              <p className="text-[13px] font-medium text-caution">Analysis failed</p>
              <p className="mt-1 text-[13px] leading-relaxed text-text-2">{turn.error}</p>
            </div>
          )}

          {!turn.pending && !turn.error && (
            <>
              {/* Answer text */}
              {turn.text && (
                <div
                  className={`rounded-lg border px-4 py-3 text-[14px] leading-relaxed text-text ${
                    turn.agent?.status === 'needs_clarification'
                      ? 'border-measure/40 bg-measure-soft/50'
                      : turn.demo
                        ? 'border-measure/30 bg-surface'
                        : 'border-border bg-surface'
                  }`}
                >
                  {turn.agent?.status === 'needs_clarification' && (
                    <p className="mb-1.5 flex items-center gap-1.5 text-[12px] font-medium text-measure">
                      <svg viewBox="0 0 14 14" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                        <circle cx="7" cy="7" r="5.6" />
                        <path d="M5.4 5.4a1.6 1.6 0 1 1 2.4 1.4c-.5.3-.8.6-.8 1.1" strokeLinecap="round" />
                        <circle cx="7" cy="10.2" r="0.7" fill="currentColor" stroke="none" />
                      </svg>
                      Clarification needed
                    </p>
                  )}
                  <WhitespaceText text={turn.text} />
                  {turn.demo && (
                    <p className="mono-readout mt-2 border-t border-border/60 pt-1.5 text-[10px] uppercase tracking-[0.1em] text-measure">
                      Demo response — fixture, not a live analysis
                    </p>
                  )}
                </div>
              )}

              {/* Structured result → chart */}
              {turn.result && <ChartPanel result={turn.result} />}

              {/* Analysis plan */}
              {turn.agent?.plan && turn.agent.status === 'success' && <PlanCard turn={turn} />}

              {/* Warnings */}
              {turn.agent?.warnings && turn.agent.warnings.length > 0 && (
                <div className="rounded-lg border border-measure/40 bg-measure-soft/50 px-4 py-2.5" role="status">
                  <p className="text-[12px] font-medium text-measure">Warnings</p>
                  <ul role="list" className="mt-1 space-y-0.5">
                    {turn.agent.warnings.map((warning, index) => (
                      <li key={index} className="text-[13px] leading-snug text-text-2">
                        · {warning}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Prefer readable document names; retain source IDs as a fallback. */}
              {turn.agent?.source_ids && turn.agent.source_ids.length > 0 && (
                <KnowledgeSources agent={turn.agent} />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function PlanCard({ turn }: { turn: ChatTurn }) {
  const plan = turn.agent!.plan!;
  const steps = [
    plan.operation && { label: 'Operation', value: plan.operation + (plan.column ? `(${plan.column})` : '') },
    plan.group_by && { label: 'Grouped by', value: plan.group_by },
    plan.filters.length > 0 && { label: 'Filters', value: plan.filters.map((f) => `${f.column} ${f.operator} ${String(f.value)}`).join('; ') },
    plan.sort_by && { label: 'Sorted by', value: `${plan.sort_by} ${plan.ascending ? '↑' : '↓'}` },
    plan.limit !== 100 && { label: 'Limit', value: String(plan.limit) },
  ].filter(Boolean) as { label: string; value: string }[];

  if (steps.length === 0) return null;

  return (
    <details className="group rounded-lg border border-border bg-surface-2/50 px-4 py-2.5">
      <summary className="cursor-pointer list-none">
        <span className="flex items-center gap-2 text-[12.5px] font-medium text-text-2 group-open:text-text">
          <svg viewBox="0 0 12 12" className="size-2.5 transition-transform group-open:rotate-90" fill="currentColor" aria-hidden="true">
            <path d="M3 1.5 8.5 6 3 10.5V1.5Z" />
          </svg>
          Analysis plan executed by the agent
          <Badge tone="ai">{plan.intent}</Badge>
        </span>
      </summary>
      <dl className="mt-2 space-y-1 border-t border-border/60 pt-2">
        {steps.map((step) => (
          <div key={step.label} className="flex items-baseline justify-between gap-3 text-[12.5px]">
            <dt className="text-text-3">{step.label}</dt>
            <dd className="mono-readout max-w-[70%] text-right text-text-2">{step.value}</dd>
          </div>
        ))}
        {plan.assumptions.length > 0 && (
          <div className="pt-1">
            <dt className="text-[12px] text-text-3">Assumptions</dt>
            {plan.assumptions.map((assumption, index) => (
              <dd key={index} className="mt-0.5 text-[12.5px] text-text-2">· {assumption}</dd>
            ))}
          </div>
        )}
      </dl>
    </details>
  );
}

function WhitespaceText({ text }: { text: string }) {
  return (
    <div className="space-y-1">
      {text.split('\n').map((line, index) =>
        line.trim().startsWith('-') ? (
          <p key={index} className="flex gap-2 pl-1">
            <span className="mt-[7px] size-1 shrink-0 rounded-full bg-copper" aria-hidden="true" />
            <span>{line.replace(/^-\s*/, '')}</span>
          </p>
        ) : line.trim() === '' ? (
          <div key={index} className="h-1" />
        ) : (
          <p key={index}>{line}</p>
        ),
      )}
    </div>
  );
}


function KnowledgeSources({ agent }: { agent: NonNullable<ChatTurn['agent']> }) {
  const rootSources = agent.results?.source_documents;
  const knowledge = agent.results?.knowledge;
  const hybridSources =
    knowledge && typeof knowledge === 'object' && 'source_documents' in knowledge
      ? (knowledge as { source_documents?: unknown }).source_documents
      : undefined;
  const rawSources = Array.isArray(rootSources) ? rootSources : hybridSources;
  const documents = Array.isArray(rawSources)
    ? rawSources.filter((source): source is string => typeof source === 'string')
    : [];
  const labels = documents.length > 0 ? documents : agent.source_ids;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] text-text-3">Knowledge sources:</span>
      {labels.map((source) => (
        <Badge key={source} tone="ai">{source}</Badge>
      ))}
    </div>
  );
}
