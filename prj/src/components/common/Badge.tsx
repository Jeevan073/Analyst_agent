import type { ReactNode } from 'react';

type Tone = 'neutral' | 'accent' | 'ai' | 'positive' | 'measure' | 'caution' | 'copper' | 'demo';

const toneClasses: Record<Tone, string> = {
  neutral: 'bg-surface-2 text-text-2 border-border',
  accent: 'bg-accent-soft text-accent border-accent/25',
  ai: 'bg-ai-soft text-ai border-ai/25',
  positive: 'bg-positive-soft text-positive border-positive/25',
  measure: 'bg-measure-soft text-measure border-measure/25',
  caution: 'bg-caution-soft text-caution border-caution/25',
  copper: 'bg-copper-soft text-copper border-copper/25',
  demo: 'bg-[repeating-linear-gradient(45deg,var(--measure-soft),var(--measure-soft)_6px,transparent_6px,transparent_12px)] text-measure border-measure/40',
};

interface BadgeProps {
  tone?: Tone;
  className?: string;
  children: ReactNode;
}

export function Badge({ tone = 'neutral', className = '', children }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[11px] font-medium tracking-wide ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

/** Persistent marker shown next to any demo-mode data. */
export function DemoBadge({ className = '' }: { className?: string }) {
  return (
    <Badge tone="demo" className={className}>
      <svg viewBox="0 0 12 12" className="size-3" fill="currentColor" aria-hidden="true">
        <path d="M6 1 1 11h10L6 1Zm0 3.2 2.8 5.6H3.2L6 4.2Z" />
      </svg>
      Demo data
    </Badge>
  );
}
