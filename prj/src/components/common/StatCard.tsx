/** Metric readout card — the instrument-panel number. */

import type { ReactNode } from 'react';

export function StatCard({
  label,
  value,
  unit,
  detail,
  tone = 'neutral',
  className = '',
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  detail?: ReactNode;
  tone?: 'neutral' | 'measure' | 'accent' | 'positive' | 'ai';
  className?: string;
}) {
  const valueColor =
    tone === 'measure' ? 'text-measure'
    : tone === 'accent' ? 'text-accent'
    : tone === 'positive' ? 'text-positive'
    : tone === 'ai' ? 'text-ai'
    : 'text-text';

  return (
    <div className={`rounded-lg border border-border bg-surface px-4 py-3.5 shadow-1 ${className}`}>
      <p className="mono-readout uppercase tracking-[0.08em] text-text-3">{label}</p>
      <p className={`mt-1.5 font-display text-[26px] leading-none tabular-nums ${valueColor}`}>
        {value}
        {unit && <span className="ml-1 text-sm font-normal text-text-3">{unit}</span>}
      </p>
      {detail && <div className="mt-1.5 text-xs text-text-3">{detail}</div>}
    </div>
  );
}
