const SEVERITY_STYLES: Record<string, { label: string; cls: string }> = {
  critical: { label: 'CRITICAL', cls: 'border-lost/40 bg-lost/15 text-lost-t' },
  high: { label: 'HIGH', cls: 'border-major/45 bg-major/15 text-major' },
  moderate: { label: 'MODERATE', cls: 'border-minor/50 bg-minor/15 text-minor' },
  low: { label: 'LOW', cls: 'border-line bg-fill text-mist' },
};

export function LoadingState({ message = 'Loading data...' }: { message?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-2.5 rounded-xl border border-line bg-panel px-4 py-4 text-xs font-medium text-paper"
    >
      <span className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-signal" />
      <span>{message}</span>
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-xl border border-line bg-deep px-4 py-4 text-xs">
      <p className="font-semibold text-paper">{title}</p>
      <p className="mt-1 text-mist">{description}</p>
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load records',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div role="alert" className="rounded-xl border border-lost/40 bg-lost/10 px-4 py-3 text-xs text-lost-t">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 opacity-90">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-2.5 rounded-full border border-line bg-fill px-3 py-1 text-[11px] font-semibold text-paper transition hover:bg-chip"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function SeverityBadge({ severity }: { severity: string }) {
  const cfg = SEVERITY_STYLES[severity] ?? {
    label: severity.toUpperCase(),
    cls: 'border-line bg-fill text-mist',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className="inline-flex items-center rounded-full border border-line bg-fill px-2 py-0.5 text-[10px] font-medium text-paper">
      {status.replace(/_/g, ' ')}
    </span>
  );
}
