import { useState } from 'react';
import { Bell, BellRing, ExternalLink, RefreshCw, X } from 'lucide-react';
import { EmptyState } from '@trinetra/shared-ui';

export interface NotificationItem {
  id: string;
  category: 'incident' | 'system' | 'realtime';
  title: string;
  details?: string;
  coords?: string;
  scope?: 'india' | 'global';
  url?: string | null;
  timestamp: string;
  read: boolean;
}

export interface NotificationPanelProps {
  open: boolean;
  notifications: NotificationItem[];
  realtimeStatus: 'connected' | 'disconnected';
  desktopAlertsEnabled: boolean;
  desktopPermission: NotificationPermission | 'unsupported';
  lastPollAt: string | null;
  pollingNow: boolean;
  onToggleOpen: () => void;
  onMarkAllRead: () => void;
  onToggleDesktopAlerts: () => void;
  onRefreshNow: () => void;
}

export function NotificationPanel({
  open,
  notifications,
  realtimeStatus,
  desktopAlertsEnabled,
  desktopPermission,
  lastPollAt,
  pollingNow,
  onToggleOpen,
  onMarkAllRead,
  onToggleDesktopAlerts,
  onRefreshNow,
}: NotificationPanelProps) {
  const [scopeFilter, setScopeFilter] = useState<'india' | 'all'>('all');
  const unreadCount = notifications.filter((n) => !n.read).length;

  const visible = notifications.filter((n) =>
    scopeFilter === 'india' ? n.scope !== 'global' : true,
  );

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggleOpen}
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
        className="relative rounded-full border border-line bg-fill p-2 text-paper transition hover:bg-chip focus:outline-none"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-lost px-1 font-mono text-[10px] font-bold text-white">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Notification Panel"
          className="absolute right-0 z-50 mt-2 w-96 max-w-[92vw] rounded-xl border border-line bg-deep p-3.5 text-paper shadow-xl"
        >
          <div className="flex items-start justify-between gap-2 border-b border-line pb-2.5">
            <div>
              <h3 className="text-xs font-semibold text-paper">
                24h Earthquake Alerts &amp; Notifications
              </h3>
              <p className="mt-0.5 font-mono text-[10px] text-mist">
                USGS 60s Live Monitor:{' '}
                <span className={realtimeStatus === 'connected' ? 'text-none-t' : 'text-warn-t'}>
                  {realtimeStatus === 'connected' ? 'Active' : 'Paused'}
                </span>
                {lastPollAt ? ` · ${new Date(lastPollAt).toLocaleTimeString()}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onRefreshNow}
                disabled={pollingNow}
                title="Check USGS past 24h feed now"
                aria-label="Check USGS feed now"
                className="rounded-md border border-line bg-panel p-1 text-mist transition hover:text-paper disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${pollingNow ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                aria-label="Close notifications"
                onClick={onToggleOpen}
                className="rounded-md border border-line bg-panel p-1 text-mist transition hover:text-paper"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
            <button
              type="button"
              onClick={onToggleDesktopAlerts}
              disabled={desktopPermission === 'unsupported'}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                desktopAlertsEnabled
                  ? 'border-none/40 bg-none/15 text-none-t'
                  : 'border-signal/40 bg-signal/15 text-signal hover:bg-signal/25'
              } disabled:opacity-40`}
            >
              <BellRing className="h-3 w-3" />
              <span>
                {desktopPermission === 'unsupported'
                  ? 'Browser Push Unsupported'
                  : desktopPermission === 'denied'
                    ? 'Desktop Alerts Blocked'
                    : desktopAlertsEnabled
                      ? 'Desktop Alerts On'
                      : 'Enable Live Alerts'}
              </span>
            </button>

            <div className="flex items-center gap-1 text-[10px]">
              <button
                type="button"
                onClick={() => setScopeFilter('all')}
                className={`rounded-full px-2 py-0.5 font-semibold transition ${
                  scopeFilter === 'all' ? 'bg-signal text-white' : 'bg-panel text-mist hover:text-paper'
                }`}
              >
                All 24h
              </button>
              <button
                type="button"
                onClick={() => setScopeFilter('india')}
                className={`rounded-full px-2 py-0.5 font-semibold transition ${
                  scopeFilter === 'india' ? 'bg-signal text-white' : 'bg-panel text-mist hover:text-paper'
                }`}
              >
                India 24h
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="ml-1 font-mono font-semibold text-signal hover:underline"
                >
                  Mark read
                </button>
              )}
            </div>
          </div>

          <div className="mt-2.5 max-h-72 overflow-y-auto pr-0.5">
            {visible.length === 0 ? (
              <EmptyState
                title={scopeFilter === 'india' ? 'No India quakes in past 24h' : 'No earthquakes in past 24h'}
                description="USGS live 24-hour feed is active and checking every 60 seconds."
              />
            ) : (
              <ul className="space-y-1.5">
                {visible.map((n) => (
                  <li
                    key={n.id}
                    className={`rounded-lg border px-2.5 py-2 text-xs transition ${
                      n.read
                        ? 'border-line bg-panel text-mist'
                        : 'border-warn/50 bg-warn/12 text-paper'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase text-mist">
                      <span>
                        {n.scope === 'india' ? 'INDIA · 24H SEISMIC' : n.scope === 'global' ? 'GLOBAL · M4.5+' : n.category}
                      </span>
                      <span>{new Date(n.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <p className="mt-0.5 font-semibold text-paper">{n.title}</p>
                    {(n.details || n.coords) && (
                      <p className="mt-0.5 text-[11px] text-mist">
                        {n.details}
                        {n.details && n.coords ? ' · ' : ''}
                        {n.coords}
                      </p>
                    )}
                    {n.url && (
                      <a
                        href={n.url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-signal hover:underline"
                      >
                        <span>USGS Event Details</span>
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
