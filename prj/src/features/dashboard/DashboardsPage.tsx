/**
 * Dashboards list — create, open, rename, delete local drafts.
 */

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { Card, CardBody } from '@/components/common/Card';
import { Dialog } from '@/components/common/Dialog';
import { Field, TextInput, TextArea } from '@/components/common/inputs';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/states';
import { ConvergenceField } from '@/components/scientific/ConvergenceField';
import { useToast } from '@/components/common/Toast';
import {
  createDashboard,
  deleteDashboard,
  listDashboards,
} from './dashboardModel';
import type { DashboardDraft } from './dashboardModel';
import { formatDate } from '@/utils/format';

export default function DashboardsPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [dashboards, setDashboards] = useState<DashboardDraft[]>(() => listDashboards());
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('Untitled dashboard');
  const [description, setDescription] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<DashboardDraft | null>(null);

  function refresh() {
    setDashboards(listDashboards());
  }

  function handleCreate() {
    const draft = createDashboard(title.trim() || 'Untitled dashboard', description.trim());
    toast('Dashboard created', 'success');
    navigate(`/dashboards/${draft.id}`);
  }

  function handleDelete() {
    if (!deleteTarget) return;
    deleteDashboard(deleteTarget.id);
    setDeleteTarget(null);
    refresh();
    toast('Dashboard deleted');
  }

  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 sm:px-6 lg:px-8 2xl:px-10">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-5 pt-6">
        <div>
          <h2 className="font-display text-2xl text-text">Dashboards</h2>
          <p className="mt-1 text-sm text-text-3">
            Compose charts, KPIs, notes and images into a presentable workspace.
            Drafts are saved locally in this browser.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <svg viewBox="0 0 14 14" className="size-4" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M7 2v10M2 7h10" strokeLinecap="round" />
          </svg>
          New dashboard
        </Button>
      </div>

      {dashboards.length === 0 ? (
        <Card instrument>
          <EmptyState
            title="No dashboards yet"
            description="Dashboards are composed from analysis results — visualize an answer in the AI Analyst, then add it to a dashboard. Or start with a blank grid."
            showField={false}
            action={
              <div className="flex flex-col items-center gap-4">
                <ConvergenceField width={260} height={130} particles={22} />
                <Button onClick={() => setCreateOpen(true)}>Create your first dashboard</Button>
              </div>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {dashboards.map((draft) => {
            const charts = draft.cards.filter((c) => c.type === 'chart').length;
            const kpis = draft.cards.filter((c) => c.type === 'kpi').length;
            const notes = draft.cards.filter((c) => c.type === 'text').length;
            return (
              <Card key={draft.id} instrument className="group relative">
                <CardBody className="pt-4">
                  <Link to={`/dashboards/${draft.id}`} className="block">
                    <h3 className="truncate font-display text-lg text-text group-hover:text-accent">
                      {draft.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 min-h-10 text-[13px] leading-snug text-text-3">
                      {draft.description || 'No description'}
                    </p>
                  </Link>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {charts > 0 && <Badge tone="accent">{charts} chart{charts === 1 ? '' : 's'}</Badge>}
                    {kpis > 0 && <Badge tone="measure">{kpis} KPI{kpis === 1 ? '' : 's'}</Badge>}
                    {notes > 0 && <Badge>{notes} note{notes === 1 ? '' : 's'}</Badge>}
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-border/70 pt-3">
                    <span className="mono-readout text-[11px] text-text-3">
                      edited {formatDate(draft.updatedAt)}
                    </span>
                    <div className="flex gap-1">
                      <Link
                        to={`/dashboards/${draft.id}`}
                        className="rounded px-2 py-1 text-[13px] font-medium text-accent hover:bg-accent-soft"
                      >
                        Open
                      </Link>
                      <button
                        onClick={() => setDeleteTarget(draft)}
                        aria-label={`Delete dashboard ${draft.title}`}
                        className="rounded px-2 py-1 text-[13px] text-text-3 hover:bg-caution-soft hover:text-caution"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New dashboard"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate}>Create dashboard</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Title" htmlFor="dash-title">
            <TextInput
              id="dash-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Q4 revenue review"
            />
          </Field>
          <Field label="Description (optional)" htmlFor="dash-desc">
            <TextArea
              id="dash-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What questions does this dashboard answer?"
            />
          </Field>
        </div>
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Delete dashboard?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="danger" onClick={handleDelete}>Delete dashboard</Button>
          </>
        }
      >
        <p className="text-sm text-text-2">
          “{deleteTarget?.title}” and its {deleteTarget?.cards.length ?? 0} card
          {deleteTarget?.cards.length === 1 ? '' : 's'} will be removed from this browser. This cannot be undone.
        </p>
      </Dialog>
    </div>
  );
}
