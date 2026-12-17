/**
 * Toast system — lightweight, accessible notifications.
 */

import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

type ToastTone = 'info' | 'success' | 'error';

interface Toast {
  id: number;
  tone: ToastTone;
  message: string;
}

interface ToastContextValue {
  toast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue>({ toast: () => {} });

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}

const toneStyles: Record<ToastTone, string> = {
  info: 'border-border',
  success: 'border-positive/40',
  error: 'border-caution/50',
};

const toneDot: Record<ToastTone, string> = {
  info: 'bg-copper',
  success: 'bg-positive',
  error: 'bg-caution',
};

let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((t) => t.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const toast = useCallback(
    (message: string, tone: ToastTone = 'info') => {
      const id = nextId++;
      setToasts((current) => [...current.slice(-3), { id, tone, message }]);
      timers.current.set(id, setTimeout(() => dismiss(id), 4200));
    },
    [dismiss],
  );

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex w-full max-w-md items-center gap-2.5 rounded-md border bg-surface px-3.5 py-2.5 shadow-2 ${toneStyles[t.tone]}`}
          >
            <span className={`size-1.5 shrink-0 rounded-full ${toneDot[t.tone]}`} aria-hidden="true" />
            <p className="text-[13px] leading-snug text-text">{t.message}</p>
            <button
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              className="ml-auto shrink-0 rounded p-1 text-text-3 hover:bg-surface-2 hover:text-text"
            >
              <svg viewBox="0 0 14 14" className="size-3" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <path d="M2 2l10 10M12 2 2 12" />
              </svg>
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
