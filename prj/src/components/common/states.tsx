import type { ReactNode } from 'react';
import { Button } from './Button';
import { ConvergenceField } from '../scientific/ConvergenceField';

export function EmptyState({
  title,
  description,
  action,
  showField = true,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  showField?: boolean;
}) {
  return (
    <div role="status" className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {showField && <ConvergenceField width={280} height={150} />}
      <h3 className="mt-2 font-display text-lg text-text">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-text-3">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Something failed',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <circle cx="20" cy="20" r="15" stroke="var(--caution)" strokeWidth="2" strokeDasharray="3 4" />
        <path d="M20 12v9" stroke="var(--caution)" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="20" cy="27" r="1.6" fill="var(--caution)" />
      </svg>
      <h3 className="mt-3 font-display text-lg text-text">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-text-2">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-surface-3 ${className}`} aria-hidden="true" />;
}

export function SkeletonCard() {
  return (
    <div className="rounded-lg border border-border bg-surface p-5" aria-hidden="true">
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="mt-3 h-8 w-1/2" />
      <Skeleton className="mt-4 h-3 w-2/3" />
    </div>
  );
}
