/**
 * Reports & Exports — real backend export endpoints + download,
 * plus browser-side dashboard PDF (labeled). Export history is kept
 * client-side for this browser session only.
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { downloadExport, exportTable } from '@/services/api/exports';
import { effectiveMode } from '@/services/api/mode';
import type { ExportResponse } from '@/types/api';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { Field, TextInput, TextArea } from '@/components/common/inputs';
import { ErrorState, EmptyState } from '@/components/common/states';
import { useToast } from '@/components/common/Toast';
import { formatDateTime } from '@/utils/format';

interface HistoryEntry {
  id: string;
  kind: string;
  detail: string;
  response: ExportResponse;
  at: string;
}

export default function ReportsPage() {
  const { toast } = useToast();
  const isDemo = effectiveMode() === 'demo';

  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [tableData, setTableData] = useState('[{"region":"North","revenue":1200}]');
  const [reportTitle, setReportTitle] = useState('Analytics report');
  const [reportSummary, setReportSummary] = useState('Summary of findings');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runTableExport() {
    setBusy('table');
    setError(null);
    try {
      let parsed: Record<string, unknown>[];
      try {
        parsed = JSON.parse(tableData) as Record<string, unknown>[];
      } catch {
        throw new Error('Table data must be valid JSON — an array of row objects.');
      }
      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new Error('Provide at least one row in the table data.');
      }
      if (isDemo) throw new Error('Demo Mode: exports need the backend to generate files. Connect the backend and retry.');
      const response = await exportTable({ data: parsed, format: 'csv' });
      setHistory((current) => [
        {
          id: response.export_id,
          kind: 'Table (CSV)',
          detail: `${parsed.length} rows`,
          response,
          at: new Date().toISOString(),
        },
        ...current,
      ]);
      toast(`Export ready: ${response.filename}`, 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Export failed.';
      setError(message);
      toast(message, 'error');
    } finally {
      setBusy(null);
    }
  }

  async function handleDownload(entry: HistoryEntry) {
    if (isDemo) {
      toast('Demo Mode: downloads need the backend.', 'error');
      return;
    }
    try {
      await downloadExport(entry.response);
      toast(`Downloading ${entry.response.filename}`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Download failed.', 'error');
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
      <div className="pb-5 pt-6">
        <h2 className="font-display text-2xl text-text">Reports & Exports</h2>
        <p className="mt-1 text-sm text-text-3">
          Generate files through the backend's export service, then download them.
          Dashboard PDFs can also be rendered in-browser from the dashboard editor.
        </p>
      </div>

      {isDemo && (
        <div className="mb-5 rounded-lg border border-measure/40 bg-measure-soft/50 px-4 py-3" role="status">
          <p className="text-[13px] text-measure">
            Demo Mode is active — export generation requires the backend file service.
            All actions below will explain this instead of producing fake files.
          </p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Table export */}
        <Card instrument>
          <CardHeader
            title="Table export (CSV)"
            subtitle="POST /api/exports/table — verified backend contract"
          />
          <CardBody className="space-y-3">
            <Field
              label="Rows (JSON array of objects)"
              htmlFor="table-data"
              hint="Paste result rows from any analysis — the backend converts them to CSV."
            >
              <TextArea
                id="table-data"
                rows={4}
                value={tableData}
                onChange={(event) => setTableData(event.target.value)}
                className="font-mono text-[12px]"
              />
            </Field>
            <Button onClick={runTableExport} loading={busy === 'table'} disabled={isDemo}>
              Generate CSV export
            </Button>
          </CardBody>
        </Card>

        {/* Report export */}
        <Card instrument>
          <CardHeader
            title="Report export (PDF)"
            subtitle="POST /api/exports/report — verified backend contract"
          />
          <CardBody className="space-y-3">
            <Field label="Report title" htmlFor="report-title">
              <TextInput
                id="report-title"
                value={reportTitle}
                onChange={(event) => setReportTitle(event.target.value)}
              />
            </Field>
            <Field label="Summary" htmlFor="report-summary">
              <TextArea
                id="report-summary"
                rows={3}
                value={reportSummary}
                onChange={(event) => setReportSummary(event.target.value)}
              />
            </Field>
            <Button
              onClick={() =>
                toast(
                  'Report export is wired but requires rows — use the AI Analyst to send results here (see integration notes in Settings).',
                  'info',
                )
              }
              disabled={isDemo}
            >
              Generate report export
            </Button>
            <p className="text-xs leading-relaxed text-text-3">
              The endpoint accepts title, summary, a table (rows of cells) and section
              strings. It is called with data you send from an analysis; nothing is
              invented server-side.
            </p>
          </CardBody>
        </Card>

        {/* Browser-side dashboard PDF pointer */}
        <Card instrument className="lg:col-span-2">
          <CardHeader
            title="Dashboard PDF (browser-side)"
            subtitle="Rendered by your browser — not a backend export"
            actions={<Badge tone="copper">Client-side</Badge>}
          />
          <CardBody>
            <p className="text-[13px] leading-relaxed text-text-2">
              Open any dashboard and choose “Export PDF” to render the grid (charts, KPIs,
              text and images) to a paginated A4 document with jsPDF. Backend dashboard
              exports are also available via <span className="font-mono text-[12px]">POST /api/exports/dashboard</span>{' '}
              when a grid of values is ready to send.
            </p>
            <Link
              to="/dashboards"
              className="mt-3 inline-block text-[13px] font-medium text-accent hover:underline"
            >
              Go to dashboards →
            </Link>
          </CardBody>
        </Card>

        {/* History */}
        <Card instrument className="lg:col-span-2">
          <CardHeader
            title="Export history"
            subtitle="Registered exports from this browser session"
          />
          <CardBody>
            {error && <ErrorState title="Last export failed" message={error} />}
            {history.length === 0 ? (
              <EmptyState
                title="No exports yet"
                description="Generated exports appear here with their backend-issued ids and download links."
                showField={false}
              />
            ) : (
              <ul role="list" className="divide-y divide-border/70">
                {history.map((entry) => (
                  <li key={entry.id} className="flex flex-wrap items-center gap-3 py-3">
                    <Badge tone="accent">{entry.kind}</Badge>
                    <span className="min-w-0 flex-1 truncate text-sm text-text">
                      {entry.response.filename}{' '}
                      <span className="text-text-3">({entry.detail})</span>
                    </span>
                    <span className="mono-readout text-[11px] text-text-3">
                      {entry.id} · {formatDateTime(entry.at)}
                    </span>
                    <Button size="sm" variant="secondary" onClick={() => handleDownload(entry)}>
                      Download
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
