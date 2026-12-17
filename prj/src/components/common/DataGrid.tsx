/**
 * DataGrid — a careful virtualization-free table for bounded result sets.
 * Handles the backend preview (≤5 rows) and analytics results (≤1000 rows)
 * by capping the rendered window with an explanatory note.
 */

import { useMemo, useState } from 'react';
import { truncate } from '@/utils/format';

export function DataGrid({
  columns,
  rows,
  maxRows = 60,
  dense = false,
}: {
  columns: string[];
  rows: Record<string, unknown>[];
  maxRows?: number;
  dense?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const shown = useMemo(
    () => (expanded ? rows : rows.slice(0, maxRows)),
    [rows, expanded, maxRows],
  );

  if (columns.length === 0 || rows.length === 0) {
    return <p className="px-5 py-6 text-center text-sm text-text-3">No rows to display.</p>;
  }

  const cellPad = dense ? 'px-2.5 py-1.5' : 'px-3 py-2';

  return (
    <div className="overflow-hidden rounded-md border border-border">
      <div className="overflow-x-auto">
        <table className="w-full min-w-max border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-border bg-surface-2">
              {columns.map((column) => (
                <th
                  key={column}
                  scope="col"
                  className={`mono-readout whitespace-nowrap font-medium text-text-2 ${cellPad}`}
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((row, rowIndex) => (
              <tr
                key={rowIndex}
                className="border-b border-border/60 last:border-0 hover:bg-surface-2/60"
              >
                {columns.map((column) => (
                  <td
                    key={column}
                    className={`whitespace-nowrap text-text ${cellPad}`}
                    title={String(row[column] ?? '')}
                  >
                    {truncate(String(row[column] ?? '—'), 48)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > maxRows && (
        <div className="border-t border-border bg-surface-2 px-3 py-2">
          <button
            onClick={() => setExpanded((value) => !value)}
            className="text-[13px] font-medium text-accent hover:underline"
          >
            {expanded
              ? 'Show fewer rows'
              : `Show all ${rows.length.toLocaleString('en-US')} rows (large tables may scroll slowly)`}
          </button>
        </div>
      )}
    </div>
  );
}
