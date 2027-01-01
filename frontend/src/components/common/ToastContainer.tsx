import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { useLending } from '../../hooks';

const STYLES = {
  SUCCESS: {
    container: 'border-emerald-200 bg-emerald-50 text-emerald-950',
    icon: CheckCircle2,
    iconColor: 'text-emerald-600',
  },
  ERROR: {
    container: 'border-red-200 bg-red-50 text-red-950',
    icon: AlertCircle,
    iconColor: 'text-red-600',
  },
  WARNING: {
    container: 'border-amber-200 bg-amber-50 text-amber-950',
    icon: AlertTriangle,
    iconColor: 'text-amber-600',
  },
  INFO: {
    container: 'border-blue-200 bg-blue-50 text-blue-950',
    icon: Info,
    iconColor: 'text-blue-600',
  },
} as const;

export function ToastContainer() {
  const { toasts, dismissToast } = useLending();

  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const cfg = STYLES[toast.variant];
        const Icon = cfg.icon;
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-lg border px-4 py-3 shadow-md ${cfg.container}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${cfg.iconColor}`} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs opacity-85">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded p-0.5 opacity-60 hover:opacity-100"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
