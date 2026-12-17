/**
 * DomainPanel — automatic detection with score readout + manual assignment.
 * Uses only the verified /api/datasets/{id}/domain endpoints.
 */

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { assignDomain, detectDomain, getDomain } from '@/services/api/datasets';
import { DOMAINS } from '@/types/api';
import type { Domain } from '@/types/api';
import { effectiveMode } from '@/services/api/mode';
import { DEMO_DOMAIN_DETECT, DEMO_DOMAIN_GET } from '@/services/api/demo/fixtures';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { ErrorState } from '@/components/common/states';
import { OrbitalLoader } from '@/components/scientific/OrbitalLoader';
import { useToast } from '@/components/common/Toast';

const DOMAIN_LABELS: Record<Domain, { label: string; detail: string }> = {
  sales: { label: 'Sales', detail: 'Revenue, regions, products, orders' },
  finance: { label: 'Finance', detail: 'Profit, cost, accounting measures' },
  enterprise: { label: 'Enterprise', detail: 'Operations, employees, organizations' },
  medical: { label: 'Medical', detail: 'Patients, diagnoses, healthcare' },
  real_estate: { label: 'Real Estate', detail: 'Properties, suburbs, rooms, land and housing prices' },
};

export function DomainPanel({ datasetId, columns }: { datasetId: string; columns: string[] }) {
  const isDemo = effectiveMode() === 'demo';
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selected, setSelected] = useState<Domain | ''>('');

  const domainQuery = useQuery({
    queryKey: ['domain', datasetId, isDemo],
    queryFn: () => (isDemo ? Promise.resolve(DEMO_DOMAIN_GET) : getDomain(datasetId)),
  });

  const detectMutation = useMutation({
    mutationFn: () => (isDemo ? Promise.resolve(DEMO_DOMAIN_DETECT) : detectDomain(datasetId)),
    onSuccess: (result) => {
      if (isDemo) {
        toast('Demo detection: sales domain suggested (fixture)', 'info');
      } else if (result.suggested_domain !== 'unknown') {
        toast(`Domain detected: ${result.suggested_domain}`, 'success');
      } else {
        toast('No domain matched confidently — assign one manually below', 'info');
      }
      queryClient.invalidateQueries({ queryKey: ['domain', datasetId] });
    },
    onError: (error) => toast(error instanceof Error ? error.message : 'Detection failed', 'error'),
  });

  const assignMutation = useMutation({
    mutationFn: (domain: Domain) => {
      if (isDemo) {
        return Promise.resolve({
          dataset_id: datasetId,
          assigned_domain: domain,
          detection_method: 'manual' as const,
          message: 'Domain assigned successfully (demo fixture)',
        });
      }
      return assignDomain(datasetId, domain);
    },
    onSuccess: () => {
      toast(`Domain assigned: ${selected}`, 'success');
      setSelected('');
      queryClient.invalidateQueries({ queryKey: ['domain', datasetId] });
    },
    onError: (error) => toast(error instanceof Error ? error.message : 'Assignment failed', 'error'),
  });

  const assigned = domainQuery.data?.assigned_domain ?? null;
  const detection = detectMutation.data;

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Current assignment */}
      <Card instrument>
        <CardHeader
          title="Assigned domain"
          subtitle="Used to route AI analysis and domain knowledge retrieval"
        />
        <CardBody>
          {domainQuery.isLoading ? (
            <OrbitalLoader label="Reading assignment…" />
          ) : domainQuery.isError ? (
            <ErrorState
              message={domainQuery.error instanceof Error ? domainQuery.error.message : 'Failed to read domain.'}
              onRetry={() => domainQuery.refetch()}
            />
          ) : assigned ? (
            <div className="flex items-start gap-3 rounded-md border border-ai/30 bg-ai-soft/50 px-4 py-3.5">
              <svg width="30" height="30" viewBox="0 0 30 30" fill="none" aria-hidden="true" className="mt-0.5 shrink-0">
                <circle cx="15" cy="15" r="11" stroke="var(--ai)" strokeWidth="1.6" />
                <circle cx="15" cy="15" r="4" fill="var(--ai)" />
                <circle cx="24" cy="9" r="1.8" fill="var(--measure)" />
              </svg>
              <div>
                <p className="font-display text-lg text-text">{DOMAIN_LABELS[assigned].label}</p>
                <p className="text-[13px] text-text-2">{DOMAIN_LABELS[assigned].detail}</p>
                <p className="mono-readout mt-1.5 text-[11px] text-text-3">
                  {domainQuery.data?.detection_method === 'manual' ? 'assigned manually' : 'assigned automatically'}
                  {domainQuery.data?.updated_at ? ` · updated ${new Date(domainQuery.data.updated_at).toLocaleString('en-US')}` : ''}
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-md border border-dashed border-border px-4 py-6 text-center">
              <p className="text-sm text-text-2">No domain assigned yet.</p>
              <p className="mt-1 text-[13px] text-text-3">
                Run detection, or assign one manually — the AI analyst requires a domain.
              </p>
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              loading={detectMutation.isPending}
              onClick={() => detectMutation.mutate()}
            >
              {detectMutation.isPending ? 'Detecting…' : 'Run auto-detection'}
            </Button>
          </div>

          {detection && (
            <div className="mt-4 rounded-md border border-border bg-surface-2/60 p-4" role="status">
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-medium text-text">
                  Detection suggests:{' '}
                  <span className="text-ai">
                    {detection.suggested_domain === 'unknown' ? 'no confident match' : DOMAIN_LABELS[detection.suggested_domain].label}
                  </span>
                </p>
                {detection.suggested_domain !== 'unknown' && detection.suggested_domain !== assigned && (
                  <Button
                    size="sm"
                    onClick={() => assignMutation.mutate(detection.suggested_domain as Domain)}
                    loading={assignMutation.isPending}
                  >
                    Accept suggestion
                  </Button>
                )}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-text-3">
                <span className="rounded-sm bg-surface-3 px-2 py-1">
                  Evidence confidence: {Math.round(detection.confidence * 100)}%
                </span>
                {detection.is_ambiguous && (
                  <Badge tone="caution">Ambiguous match</Badge>
                )}
              </div>
              <p className="mt-2 text-[12px] text-text-2">{detection.reason}</p>
              {detection.is_ambiguous && detection.runner_up_domain && (
                <p className="mt-1 text-[12px] text-text-3">
                  Competing domains: {detection.candidate_domain} and {detection.runner_up_domain}.
                  Please assign the correct domain manually.
                </p>
              )}
              <div className="mt-3 space-y-1.5">
                {DOMAINS.map((domain) => {
                  const score = detection.scores[domain] ?? 0;
                  const max = Math.max(...DOMAINS.map((d) => detection.scores[d] ?? 0), 1);
                  return (
                    <div key={domain} className="flex items-center gap-2.5">
                      <span className="w-20 text-[12px] capitalize text-text-2">{domain}</span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
                        <div
                          className={`h-full rounded-full ${domain === detection.suggested_domain ? 'bg-ai' : 'bg-border-strong'}`}
                          style={{ width: `${(score / max) * 100}%` }}
                        />
                      </div>
                      <span className="mono-readout w-6 text-right text-[11px] text-text-3">{score}</span>
                    </div>
                  );
                })}
              </div>
              {(() => {
                const matched = Object.entries(detection.matched_columns).flatMap(([domain, matchedCols]) =>
                  (matchedCols ?? []).map((column) => ({ domain, column })),
                );
                if (matched.length === 0) return null;
                return (
                  <div className="mt-3 border-t border-border pt-2.5">
                    <p className="text-[11px] text-text-3">Matched columns</p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {matched.map(({ domain, column }) => (
                        <Badge key={`${domain}:${column}`} tone="ai">
                          <span className="font-mono">{column}</span> → {domain}
                        </Badge>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </CardBody>
      </Card>

      {/* Manual assignment */}
      <Card instrument>
        <CardHeader title="Assign manually" subtitle="Override or complete the detection" />
        <CardBody>
          <fieldset>
            <legend className="mb-2.5 text-[13px] text-text-3">Choose a domain</legend>
            <div className="grid grid-cols-2 gap-2">
              {DOMAINS.map((domain) => {
                const active = selected === domain;
                const current = assigned === domain;
                return (
                  <button
                    key={domain}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelected(domain)}
                    className={`rounded-md border px-3.5 py-3 text-left transition-colors ${
                      active
                        ? 'border-ai bg-ai-soft/60 ring-2 ring-ai/20'
                        : 'border-border hover:border-border-strong hover:bg-surface-2'
                    }`}
                  >
                    <span className="flex items-center justify-between">
                      <span className="text-sm font-medium text-text">{DOMAIN_LABELS[domain].label}</span>
                      {current && <Badge tone="positive">current</Badge>}
                    </span>
                    <span className="mt-0.5 block text-[12px] leading-snug text-text-3">
                      {DOMAIN_LABELS[domain].detail}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>
          <Button
            className="mt-4"
            disabled={!selected}
            loading={assignMutation.isPending}
            onClick={() => selected && assignMutation.mutate(selected)}
          >
            Assign {selected ? DOMAIN_LABELS[selected].label : 'domain'}
          </Button>

          {columns.length > 0 && (
            <div className="mt-5 border-t border-border pt-4">
              <p className="text-[11px] text-text-3">Columns considered ({columns.length})</p>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {columns.map((column) => (
                  <span key={column} className="mono-readout rounded-sm bg-surface-2 px-1.5 py-0.5 text-[10.5px] text-text-2">
                    {column}
                  </span>
                ))}
              </div>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
