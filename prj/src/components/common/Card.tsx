import type { HTMLAttributes, ReactNode } from 'react';

interface CardProps extends HTMLAttributes<HTMLElement> {
  /** Show the measurement-tick top rule (instrument styling). */
  instrument?: boolean;
  children: ReactNode;
}

export function Card({ instrument = false, className = '', children, ...rest }: CardProps) {
  return (
    <section
      className={`bg-surface border border-border rounded-lg shadow-1 overflow-hidden ${className}`}
      {...rest}
    >
      {instrument && <div className="tick-rule" aria-hidden="true" />}
      {children}
    </section>
  );
}

export function CardHeader({
  title,
  subtitle,
  actions,
  className = '',
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={`flex items-start justify-between gap-4 px-5 pt-4 pb-3 ${className}`}>
      <div className="min-w-0">
        <h3 className="font-display text-[17px] leading-snug text-text">{title}</h3>
        {subtitle && <p className="mt-0.5 text-[13px] text-text-3">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  );
}

export function CardBody({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className={`px-5 pb-5 ${className}`}>{children}</div>;
}
