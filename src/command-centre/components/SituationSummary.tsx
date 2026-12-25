import { AlertTriangle, Calendar, Database, FileText, Hourglass, Layers } from 'lucide-react';
import type { OverviewSituationCounts } from '@trinetra/api-client';
import { ErrorState, LoadingState } from '@trinetra/shared-ui';

export interface SituationSummaryProps {
  counts: OverviewSituationCounts | null;
  districtsCount: number;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function SituationSummary({
  counts,
  districtsCount,
  loading,
  error,
  onRetry,
}: SituationSummaryProps) {
  if (loading) return <LoadingState message="Loading statewide situation summary..." />;
  if (error) return <ErrorState title="Situation summary unavailable" message={error} onRetry={onRetry} />;

  const cards = [
    {
      label: 'Active Events',
      value: counts ? String(counts.activeDisasterEvents) : 'Unavailable',
      icon: Calendar,
      accentBorder: 'border-l-signal',
      iconBg: 'bg-signal/15 text-signal',
    },
    {
      label: 'Incidents',
      value: counts ? String(counts.reportedIncidents) : 'Unavailable',
      icon: FileText,
      accentBorder: 'border-l-none',
      iconBg: 'bg-none/15 text-none',
    },
    {
      label: 'Awaiting Review',
      value: counts ? String(counts.awaitingVerification) : 'Unavailable',
      icon: Hourglass,
      accentBorder: 'border-l-minor',
      iconBg: 'bg-minor/15 text-minor',
    },
    {
      label: 'Critical Priority',
      value: counts ? String(counts.criticalIncidents) : 'Unavailable',
      icon: AlertTriangle,
      accentBorder: 'border-l-lost',
      iconBg: 'bg-lost/15 text-lost',
    },
    {
      label: 'Districts Loaded',
      value: String(districtsCount),
      icon: Layers,
      accentBorder: 'border-l-cyan',
      iconBg: 'bg-cyan/15 text-cyan',
    },
    {
      label: 'Field Reports',
      value: counts ? String(counts.evidenceRecords) : 'Unavailable',
      icon: Database,
      accentBorder: 'border-l-major',
      iconBg: 'bg-major/15 text-major',
    },
  ];

  return (
    <section
      aria-label="Statewide Situation Summary"
      className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6"
    >
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div
            key={c.label}
            className={`flex items-center gap-3 rounded-xl border border-line border-l-4 ${c.accentBorder} bg-panel px-3.5 py-3 shadow-sm transition hover:-translate-y-0.5`}
          >
            <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line ${c.iconBg}`}>
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[10px] font-semibold tracking-wider text-mist uppercase">
                {c.label}
              </p>
              <p className="font-display mt-1 text-[22px] leading-none font-bold tracking-tight text-paper tabular-nums">
                {c.value}
              </p>
            </div>
          </div>
        );
      })}
    </section>
  );
}
