/**
 * CleaningPanel — review-and-approve workflow.
 * Nothing is applied without explicit user approval: proposals are fetched,
 * explained, individually approved/rejected, then executed via the verified
 * /cleaning/apply endpoint with only the approved proposal ids.
 */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { applyCleaning, fetchCleaningProposals } from '@/services/api/datasets';
import { effectiveMode } from '@/services/api/mode';
import { DEMO_CLEANING } from '@/services/api/demo/fixtures';
import type { CleaningApplyResponse, CleaningProposal } from '@/types/api';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { Dialog } from '@/components/common/Dialog';
import { ErrorState, EmptyState } from '@/components/common/states';
import { OrbitalLoader } from '@/components/scientific/OrbitalLoader';
import { useToast } from '@/components/common/Toast';
import { formatNumber } from '@/utils/format';
import { useDatasetStore } from '@/stores/datasets';

const ISSUE_META: Record<string, { label: string; tone: 'measure' | 'caution' | 'accent' }> = {
  missing_values: { label: 'Missing values', tone: 'measure' },
  duplicate_rows: { label: 'Duplicate rows', tone: 'caution' },
  extra_whitespace: { label: 'Extra whitespace', tone: 'accent' },
};

function ProposalRow({
  proposal,
  approved,
  onToggle,
}: {
  proposal: CleaningProposal;
  approved: boolean;
  onToggle: () => void;
}) {
  const meta = ISSUE_META[proposal.issue] ?? { label: proposal.issue, tone: 'measure' as const };
  return (
    <li
      className={`flex items-start gap-3 px-5 py-3.5 transition-colors ${
        approved ? 'bg-positive-soft/30' : ''
      }`}
    >
      <label className="mt-0.5 flex shrink-0 cursor-pointer items-center">
        <input
          type="checkbox"
          checked={approved}
          onChange={onToggle}
          aria-label={`Approve proposal: ${proposal.suggested_action}`}
          className="size-4 accent-[var(--positive)]"
        />
      </label>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={meta.tone}>{meta.label}</Badge>
          {proposal.column && (
            <span className="mono-readout rounded-sm bg-surface-2 px-1.5 py-0.5 text-[11px] text-text-2">
              {proposal.column}
            </span>
          )}
          <span className="mono-readout text-[11px] text-text-3">
            {formatNumber(proposal.affected_rows)} row{proposal.affected_rows === 1 ? '' : 's'} affected
          </span>
        </div>
        <p className="mt-1 text-[13px] leading-snug text-text">{proposal.suggested_action}</p>
        <p className="mono-readout mt-0.5 text-[10.5px] text-text-3">
          strategy: {proposal.strategy} · proposal: {proposal.proposal_id}
        </p>
      </div>
    </li>
  );
}

export function CleaningPanel({ datasetId }: { datasetId: string }) {
  const isDemo = effectiveMode() === 'demo';
  const navigate = useNavigate();
  const registerDataset = useDatasetStore((state) => state.register);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [approvedIds, setApprovedIds] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [execution, setExecution] = useState<CleaningApplyResponse | null>(null);

  const proposalsQuery = useQuery({
    queryKey: ['cleaning-proposals', datasetId, isDemo],
    queryFn: () => (isDemo ? Promise.resolve(DEMO_CLEANING) : fetchCleaningProposals(datasetId)),
    staleTime: 0,
  });

  const applyMutation = useMutation({
    mutationFn: (ids: string[]) => {
      if (isDemo) {
        return Promise.resolve<CleaningApplyResponse>({
          cleaned_id: `clean_demo_${Date.now()}`,
          source_dataset_id: datasetId,
          cleaned_file: 'demo_cleaned.csv',
          file_format: 'csv',
          original_rows: DEMO_CLEANING.total_rows,
          cleaned_rows: DEMO_CLEANING.total_rows - 1,
          approved_operations: ids.map((id) => ({
            proposal_id: id,
            issue: 'demo',
            column: null,
            action: 'Demo execution (fixture)',
            result: 'applied in demo mode',
          })),
          message: 'Demo execution — no real file was modified.',
        });
      }
      return applyCleaning(datasetId, ids);
    },
    onSuccess: (result) => {
      setExecution(result);
      setConfirmOpen(false);
      setApprovedIds(new Set());
      toast(
        isDemo
          ? 'Demo cleaning executed (fixture only)'
          : `Cleaning applied — cleaned file ${result.cleaned_file}`,
        'success',
      );
      queryClient.invalidateQueries({ queryKey: ['profile', datasetId] });
      queryClient.invalidateQueries({ queryKey: ['cleaning-proposals', datasetId] });
      queryClient.invalidateQueries({ queryKey: ['datasets'] });
      if (!isDemo && result.dataset) {
        registerDataset(result.dataset);
        navigate(`/datasets/${result.dataset.dataset_id}`);
      }
    },
    onError: (error) => {
      setConfirmOpen(false);
      toast(error instanceof Error ? error.message : 'Cleaning failed', 'error');
    },
  });

  const proposals = proposalsQuery.data?.proposals ?? [];
  const approvedList = Array.from(approvedIds);

  function toggle(id: string) {
    setApprovedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (proposalsQuery.isLoading) {
    return (
      <Card>
        <CardBody className="flex items-center justify-center py-12">
          <OrbitalLoader tone="accent" label="Generating cleaning proposals…" />
        </CardBody>
      </Card>
    );
  }

  if (proposalsQuery.isError) {
    return (
      <Card>
        <ErrorState
          title="Could not generate proposals"
          message={proposalsQuery.error instanceof Error ? proposalsQuery.error.message : 'The backend request failed.'}
          onRetry={() => proposalsQuery.refetch()}
        />
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <Card instrument>
        <CardHeader
          title="Cleaning proposals"
          subtitle={
            proposalsQuery.data
              ? `${proposalsQuery.data.total_proposals} proposal${proposalsQuery.data.total_proposals === 1 ? '' : 's'} from ${formatNumber(proposalsQuery.data.total_rows)} rows · nothing is applied without your approval`
              : undefined
          }
          actions={
            proposals.length > 0 ? (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setApprovedIds(new Set(proposals.map((p) => p.proposal_id)))}
                  disabled={approvedIds.size === proposals.length}
                >
                  Select all
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setApprovedIds(new Set())}
                  disabled={approvedIds.size === 0}
                >
                  Clear
                </Button>
              </div>
            ) : undefined
          }
        />
        <CardBody className="px-0 pb-0">
          {proposals.length === 0 ? (
            <EmptyState
              title="No cleaning proposals"
              description="The profiler found no missing values, duplicates or whitespace issues worth acting on. The dataset looks clean."
              showField={false}
            />
          ) : (
            <>
              <ul role="list" className="divide-y divide-border/70 border-t border-border">
                {proposals.map((proposal) => (
                  <ProposalRow
                    key={proposal.proposal_id}
                    proposal={proposal}
                    approved={approvedIds.has(proposal.proposal_id)}
                    onToggle={() => toggle(proposal.proposal_id)}
                  />
                ))}
              </ul>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3.5">
                <p className="text-[13px] text-text-2">
                  {approvedIds.size} of {proposals.length} selected
                  {approvedIds.size === 0 && ' — select proposals to execute'}
                </p>
                <Button
                  disabled={approvedIds.size === 0}
                  onClick={() => setConfirmOpen(true)}
                >
                  Review & execute {approvedIds.size} change{approvedIds.size === 1 ? '' : 's'}
                </Button>
              </div>
            </>
          )}
        </CardBody>
      </Card>

      {execution && (
        <Card instrument>
          <CardHeader
            title="Execution result"
            subtitle={execution.message}
            actions={<Badge tone={isDemo ? 'demo' : 'positive'}>{isDemo ? 'Demo run' : 'Applied'}</Badge>}
          />
          <CardBody>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-md border border-border bg-surface-2/60 px-4 py-3">
                <p className="text-[11px] text-text-3">Original rows</p>
                <p className="mono-readout mt-1 text-lg text-text">{formatNumber(execution.original_rows)}</p>
              </div>
              <div className="rounded-md border border-border bg-surface-2/60 px-4 py-3">
                <p className="text-[11px] text-text-3">Cleaned rows</p>
                <p className="mono-readout mt-1 text-lg text-text">{formatNumber(execution.cleaned_rows)}</p>
              </div>
              <div className="rounded-md border border-border bg-surface-2/60 px-4 py-3">
                <p className="text-[11px] text-text-3">Cleaned file</p>
                <p className="mono-readout mt-1 truncate text-sm text-text" title={execution.cleaned_file}>
                  {execution.cleaned_file}
                </p>
              </div>
            </div>
            {execution.approved_operations.length > 0 && (
              <div className="mt-4 overflow-hidden rounded-md border border-border">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-border bg-surface-2">
                      <th scope="col" className="px-3 py-2 font-medium text-text-2">Operation</th>
                      <th scope="col" className="px-3 py-2 font-medium text-text-2">Column</th>
                      <th scope="col" className="px-3 py-2 font-medium text-text-2">Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {execution.approved_operations.map((change) => (
                      <tr key={change.proposal_id} className="border-b border-border/60 last:border-0">
                        <td className="px-3 py-2 text-text">{change.action}</td>
                        <td className="mono-readout px-3 py-2 text-[12px] text-text-2">{change.column ?? 'all rows'}</td>
                        <td className="px-3 py-2 text-text-2">{change.result}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-3 text-xs leading-relaxed text-text-3">
              The cleaned output is registered as a separate dataset. The original dataset remains unchanged.
            </p>
          </CardBody>
        </Card>
      )}

      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Execute approved cleaning?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>Cancel</Button>
            <Button
              loading={applyMutation.isPending}
              onClick={() => applyMutation.mutate(approvedList)}
            >
              Execute {approvedList.length} change{approvedList.length === 1 ? '' : 's'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-2">
          The approved operations will be applied by the backend and saved as a new
          cleaned file. The original dataset is not modified.
        </p>
        <ul role="list" className="mt-3 space-y-1.5">
          {approvedList.map((id) => {
            const proposal = proposals.find((p) => p.proposal_id === id);
            return (
              <li key={id} className="flex items-start gap-2 text-[13px] text-text">
                <svg viewBox="0 0 14 14" className="mt-0.5 size-3.5 shrink-0 text-positive" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="m2.5 7.5 3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {proposal?.suggested_action ?? id}
              </li>
            );
          })}
        </ul>
      </Dialog>
    </div>
  );
}
